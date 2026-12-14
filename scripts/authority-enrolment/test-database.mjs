// Run with node --test scripts/authority-enrolment/test-database.mjs.
// PGlite starts fresh in memory. Supabase Auth identities and JWT claims below are fixtures.
// For multi-session checks, provide AUTHORITY_TEST_PG_BIN=/path/to/postgresql/bin and
// a resolvable pg driver (e.g. NODE_PATH to a temporary npm install). The runner creates its own database.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { nativeDatabase } from "./disposable-postgres.mjs";
import { PGlite } from "../../integration-audit/pg/node_modules/@electric-sql/pglite/dist/index.js";
import { pgcrypto } from "../../integration-audit/pg/node_modules/@electric-sql/pglite/dist/contrib/pgcrypto.js";

const schema = "authority_enrolment_private";
const agencyA = randomUUID();
const agencyB = randomUUID();
const officerA = { id: randomUUID(), email: "officer-a@example.invalid", aal: "aal2" };
const officerB = { id: randomUUID(), email: "officer-b@example.invalid", aal: "aal2" };
const guardian = { id: randomUUID(), email: "guardian@example.invalid", aal: "aal1" };
const unrelated = { id: randomUUID(), email: "unrelated@example.invalid", aal: "aal1" };

async function bootstrap(db) {
  await db.exec(`
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE service_role NOLOGIN BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE SCHEMA extensions;
    CREATE EXTENSION pgcrypto WITH SCHEMA extensions;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, email_confirmed_at timestamptz,banned_until timestamptz);
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$
      SELECT nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT (auth.jwt()->>'sub')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
  `);
  const migration = new URL(
    "../../supabase/migrations/20261205200000_authority_managed_enrolment.sql",
    import.meta.url,
  );
  await db.exec(readFileSync(migration, "utf8"));
  for (const subject of [officerA, officerB, guardian, unrelated]) {
    await db.query("INSERT INTO auth.users(id,email,email_confirmed_at) VALUES ($1,$2,now())", [
      subject.id,
      subject.email,
    ]);
  }
  await db.query(
    `INSERT INTO ${schema}.organisations(id,name,verified_at)
    VALUES ($1,'North Test Authority',now()), ($2,'South Test Authority',now())`,
    [agencyA, agencyB],
  );
  await db.query(
    `INSERT INTO ${schema}.staff(authority_id,user_id,role)
    VALUES ($1,$2,'administrator'),($3,$4,'administrator')`,
    [agencyA, officerA.id, agencyB, officerB.id],
  );
}

function actorQuery(db, subject, sql, args = []) {
  return db.transaction(async (tx) => {
    const role = subject === "anon" || subject === "service_role" ? subject : "authenticated";
    await tx.exec("SET LOCAL ROLE " + role);
    const claims =
      typeof subject === "string"
        ? { role }
        : { role, sub: subject.id, email: subject.email, aal: subject.aal };
    await tx.query("SELECT set_config('request.jwt.claims',$1,true)", [JSON.stringify(claims)]);
    return (await tx.query(sql, args)).rows;
  });
}

function firstValue(rows) {
  return Object.values(rows[0])[0];
}

test("authority-managed enrolments in a disposable PostgreSQL database", async (t) => {
  const db = process.env.AUTHORITY_TEST_PG_BIN
    ? await nativeDatabase(process.env.AUTHORITY_TEST_PG_BIN)
    : new PGlite({ extensions: { pgcrypto } });
  t.after(() => db.close());
  await bootstrap(db);
  const rpc = (subject, sql, args) =>
    actorQuery(db, subject, "SELECT public." + sql, args).then(firstValue);
  const workspaces = (subject) => rpc(subject, "authority_my_workspaces()");
  const open = (subject, authority, email = guardian.email) =>
    rpc(subject, "authority_open_enrolment($1,$2,$3)", [authority, "Learner A", email]);
  const reissue = (subject, id) => rpc(subject, "authority_reissue_invitation($1)", [id]);
  const close = (subject, id) => rpc(subject, "authority_close_enrolment($1)", [id]);
  const preview = (subject, token) => rpc(subject, "authority_preview_invitation($1)", [token]);
  const matches = (subject, token, email) =>
    rpc(subject, "authority_invite_matches($1,$2)", [token, email]);
  const claim = (subject, token) => rpc(subject, "authority_claim_invitation($1)", [token]);
  const reserve = (subject, email, token = null) =>
    rpc(subject, "authority_reserve_signin($1,$2)", [email, token]);
  let invitation, secondInvitation;

  await t.test(
    "only the verified authority administrator with MFA can open its enrolments",
    async () => {
      const staff = await workspaces(officerA);
      assert.deepEqual(
        staff.authorities.map((x) => x.id),
        [agencyA],
      );
      assert.deepEqual((await workspaces({ ...officerA, aal: "aal1" })).authorities, []);
      assert.equal((await workspaces({ ...officerA, aal: "aal1" })).staff_mfa_required, true);
      assert.equal((await workspaces(guardian)).staff_mfa_required, false);
      await assert.rejects(open({ ...officerA, aal: "aal1" }, agencyA));
      await assert.rejects(open(officerA, agencyB));
      await assert.rejects(open(guardian, agencyA));
      await assert.rejects(open("anon", agencyA));
      invitation = await open(officerA, agencyA, guardian.email.toUpperCase());
      assert.ok(invitation.enrolment_id);
      assert.ok(invitation.invitation_token);
      assert.ok(Date.parse(invitation.expires_at) > 0);
    },
  );

  await t.test(
    "an invitation is scoped to its intended guardian and concealed from other workspaces",
    async () => {
      const staff = await workspaces(officerA);
      assert.equal(staff.managed_enrolments[0].id, invitation.enrolment_id);
      assert.equal(staff.managed_enrolments[0].status, "invited");
      assert.deepEqual((await workspaces(officerB)).managed_enrolments, []);
      assert.deepEqual((await workspaces(guardian)).guardian_enrolments, []);
      assert.equal(JSON.stringify(staff).includes(invitation.invitation_token), false);
      const saved = (
        await db.query(`SELECT to_jsonb(e) AS record FROM ${schema}.enrolments e WHERE id=$1`, [
          invitation.enrolment_id,
        ])
      ).rows[0].record;
      assert.ok(saved.invite_digest);
      assert.equal(JSON.stringify(saved).includes(invitation.invitation_token), false);
      await assert.rejects(actorQuery(db, unrelated, `SELECT * FROM ${schema}.enrolments`));
      await assert.rejects(actorQuery(db, officerA, `UPDATE ${schema}.staff SET active=false`));
      await assert.rejects(matches(guardian, invitation.invitation_token, guardian.email));
      assert.equal(await matches("service_role", invitation.invitation_token, guardian.email), true);
      assert.equal(await matches("service_role", invitation.invitation_token, unrelated.email), false);
      assert.equal(await preview(unrelated, invitation.invitation_token), null);
      assert.equal((await preview(guardian, invitation.invitation_token)).learner_label, "Learner A");
      await assert.rejects(claim(unrelated, invitation.invitation_token));
      await assert.rejects(claim(guardian, invitation.enrolment_id));
      await assert.rejects(reissue(officerB, invitation.enrolment_id));
      await assert.rejects(close(officerB, invitation.enrolment_id));
    },
  );

  await t.test(
    "only the dispatch service can reserve a sign-in for an eligible email, once per cooldown",
    async () => {
      await assert.rejects(reserve("anon", guardian.email, invitation.invitation_token));
      await assert.rejects(reserve(unrelated, guardian.email, invitation.invitation_token));
      assert.equal(await reserve("service_role", unrelated.email), null);
      assert.equal(await reserve("service_role", guardian.email), null);
      assert.equal(await reserve("service_role", unrelated.email, invitation.invitation_token), null);
      assert.equal(await reserve("service_role", officerA.email, invitation.enrolment_id), null);
      assert.equal(
        await reserve("service_role", guardian.email, invitation.invitation_token),
        "existing",
      );
      const newEmail = "new-guardian@example.invalid";
      const pending = await open(officerA, agencyA, newEmail);
      assert.equal(await reserve("service_role", newEmail, pending.invitation_token), "invite");
      await close(officerA, pending.enrolment_id);
      assert.equal(
        await reserve("service_role", guardian.email.toUpperCase(), invitation.invitation_token),
        null,
      );
      assert.equal(await reserve("service_role", officerA.email), "existing");
      assert.equal(await reserve("service_role", officerA.email), null);
    },
  );

  await t.test(
    "rotation invalidates the old invitation, and the verified email must still match at claim",
    async () => {
      const rotated = await reissue(officerA, invitation.enrolment_id);
      assert.equal(rotated.enrolment_id, invitation.enrolment_id);
      assert.notEqual(rotated.invitation_token, invitation.invitation_token);
      assert.equal(await matches("service_role", invitation.invitation_token, guardian.email), false);
      await assert.rejects(claim(guardian, invitation.invitation_token));
      await db.query("UPDATE auth.users SET email_confirmed_at=NULL WHERE id=$1", [guardian.id]);
      await assert.rejects(claim(guardian, rotated.invitation_token));
      await db.query("UPDATE auth.users SET email_confirmed_at=now() WHERE id=$1", [guardian.id]);
      assert.equal(await claim(guardian, rotated.invitation_token), invitation.enrolment_id);
      await assert.rejects(claim(guardian, rotated.invitation_token));
      assert.equal(await matches("service_role", rotated.invitation_token, guardian.email), false);
      assert.deepEqual(
        (await workspaces(guardian)).guardian_enrolments.map((x) => x.id),
        [invitation.enrolment_id],
      );
      assert.deepEqual((await workspaces(unrelated)).guardian_enrolments, []);
      assert.deepEqual((await workspaces(guardian)).authorities, []);
      await assert.rejects(reissue(officerA, invitation.enrolment_id));
      await assert.rejects(close(guardian, invitation.enrolment_id));
    },
  );

  await t.test(
    "the same create request is recorded only once; retry does not reveal its token",
    async () => {
      const requestId = randomUUID();
      const args = [agencyB, "Learner B", unrelated.email, requestId];
      const signature = "authority_open_enrolment($1,$2,$3,$4)";
      const first = await rpc(officerB, signature, args);
      await assert.rejects(rpc(officerB, signature, args), { code: "23505" });
      const rows = await db.query(
        `SELECT e.id, count(log.id)::int AS opened FROM ${schema}.enrolments e
      JOIN ${schema}.events log ON log.enrolment_id=e.id AND log.action='opened'
      WHERE e.authority_id=$1 AND e.created_by=$2 AND e.request_id=$3 GROUP BY e.id`,
        [agencyB, officerB.id, requestId],
      );
      assert.deepEqual(rows.rows, [{ id: first.enrolment_id, opened: 1 }]);
      await close(officerB, first.enrolment_id);
    },
  );

  await t.test(
    "an unverified organisation cannot operate and a blocked guardian cannot claim or reopen access",
    async () => {
      await db.query(`UPDATE ${schema}.organisations SET verified_at=NULL WHERE id=$1`, [agencyB]);
      assert.deepEqual((await workspaces(officerB)).authorities, []);
      assert.equal(await reserve("service_role", officerB.email), null);
      await assert.rejects(open(officerB, agencyB));
      await db.query(`UPDATE ${schema}.organisations SET verified_at=now() WHERE id=$1`, [agencyB]);
      const pending = await open(officerB, agencyB, unrelated.email);
      await db.query("UPDATE auth.users SET banned_until=now()+interval '1 day' WHERE id=$1", [
        unrelated.id,
      ]);
      assert.equal(await reserve("service_role", unrelated.email, pending.invitation_token), null);
      assert.equal(await preview(unrelated, pending.invitation_token), null);
      await assert.rejects(claim(unrelated, pending.invitation_token));
      await db.query("UPDATE auth.users SET banned_until=NULL WHERE id=$1", [unrelated.id]);
      await claim(unrelated, pending.invitation_token);
      assert.deepEqual(
        (await workspaces(unrelated)).guardian_enrolments.map((e) => e.id),
        [pending.enrolment_id],
      );
      await db.query("UPDATE auth.users SET banned_until=now()+interval '1 day' WHERE id=$1", [
        unrelated.id,
      ]);
      assert.deepEqual((await workspaces(unrelated)).guardian_enrolments, []);
      assert.equal(await reserve("service_role", unrelated.email), null);
      await db.query("UPDATE auth.users SET banned_until=NULL WHERE id=$1", [unrelated.id]);
      await close(officerB, pending.enrolment_id);
    },
  );

  await t.test(
    "expiring or closing one account leaves the guardian's other authority account intact",
    async () => {
      secondInvitation = await open(officerB, agencyB);
      await db.query(
        `UPDATE ${schema}.enrolments SET expires_at=now()-interval '1 minute' WHERE id=$1`,
        [secondInvitation.enrolment_id],
      );
      assert.equal(
        await matches("service_role", secondInvitation.invitation_token, guardian.email),
        false,
      );
      await assert.rejects(claim(guardian, secondInvitation.invitation_token));
      const newToken = await reissue(officerB, secondInvitation.enrolment_id);
      await claim(guardian, newToken.invitation_token);
      assert.deepEqual(
        (await workspaces(guardian)).guardian_enrolments.map((x) => x.id).sort(),
        [invitation.enrolment_id, secondInvitation.enrolment_id].sort(),
      );
      await close(officerA, invitation.enrolment_id);
      assert.deepEqual(
        (await workspaces(guardian)).guardian_enrolments.map((x) => x.id),
        [secondInvitation.enrolment_id],
      );
      assert.equal(
        (await workspaces(officerA)).managed_enrolments.find((e) => e.id === invitation.enrolment_id)
          .status,
        "closed",
      );
      await assert.rejects(reissue(officerA, invitation.enrolment_id));
      assert.equal(
        (await db.query("SELECT count(*)::int AS n FROM auth.users WHERE id=$1", [guardian.id])).rows[0]
          .n,
        1,
      );
      const pending = await open(officerA, agencyA, unrelated.email);
      await close(officerA, pending.enrolment_id);
      await assert.rejects(claim(unrelated, pending.invitation_token));
    },
  );

  await t.test(
    "two simultaneous claims on distinct database sessions create one membership and one claim event",
    { skip: !db.parallelSessions },
    async () => {
      const pending = await open(officerB, agencyB, unrelated.email);
      const claims = await Promise.allSettled([
        claim(unrelated, pending.invitation_token),
        claim(unrelated, pending.invitation_token),
      ]);
      assert.equal(claims.filter((r) => r.status === "fulfilled").length, 1);
      assert.equal(claims.filter((r) => r.status === "rejected").length, 1);
      const events = await db.query(
        `SELECT action FROM ${schema}.events WHERE enrolment_id=$1 ORDER BY id`,
        [pending.enrolment_id],
      );
      assert.deepEqual(
        events.rows.map((event) => event.action),
        ["opened", "claimed"],
      );
      await close(officerB, pending.enrolment_id);
    },
  );

  await t.test(
    "suspending an authority or deactivating an officer takes effect on the next request",
    async () => {
      await db.query(`UPDATE ${schema}.staff SET active=false WHERE user_id=$1`, [officerA.id]);
      assert.deepEqual((await workspaces(officerA)).managed_enrolments, []);
      await assert.rejects(open(officerA, agencyA));
      await db.query(`UPDATE ${schema}.organisations SET suspended_at=now() WHERE id=$1`, [agencyB]);
      assert.deepEqual((await workspaces(officerB)).authorities, []);
      assert.deepEqual((await workspaces(guardian)).guardian_enrolments, []);
      await assert.rejects(open(officerB, agencyB));
    },
  );
});
