// Optional native runner. It owns a temporary cluster, accepts only password-authenticated loopback connections,
// and never reads a database URL. Supply a local PostgreSQL bin directory and the pg test driver.
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { createRequire } from "node:module";

async function freeLocalPort() {
  const server = createServer();
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const port = server.address().port;
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
}

export async function nativeDatabase(binDirectory) {
  const { Pool } = createRequire(import.meta.url)("pg");
  const folder = mkdtempSync(path.join(tmpdir(), "mylearna-enrolment-"));
  let cluster = path.join(folder, "cluster");
  const control = path.join(binDirectory, "pg_ctl");
  const user = "postgres";
  const password = randomBytes(32).toString("hex");
  const passFile = path.join(folder, "init.pw");
  let started = false;
  let pool;
  const close = async () => {
    try {
      if (pool) await pool.end();
    } finally {
      if (started) execFileSync(control, ["-D", cluster, "-m", "fast", "-w", "stop"], { stdio: "pipe" });
      rmSync(folder, { recursive: true, force: true });
    }
  };
  try {
    const port = await freeLocalPort();
    writeFileSync(passFile, password + "\n", { mode: 0o600 });
    execFileSync(
      path.join(binDirectory, "initdb"),
      [
        "-D",
        cluster,
        "-U",
        user,
        "--encoding=UTF8",
        "--no-locale",
        "--auth=scram-sha-256",
        "--pwfile=" + passFile,
      ],
      { stdio: "pipe" },
    );
    rmSync(passFile);
    function start(){
    execFileSync(
      control,
      [
        "-D",
        cluster,
        "-l",
        path.join(folder, "pg.log"),
        "-o",
        "-h 127.0.0.1 -p " + port + " -c unix_socket_directories=''",
        "-w",
        "start",
      ],
      { stdio: "pipe" },
    );
    started = true;
    pool = new Pool({
      host: "127.0.0.1",
      port,
      user,
      database: "postgres",
      ssl: false,
      password,
      max: 6,
    });
    }
    start();
    return {
      async restoreCopy(){
        // Only this launcher's random, disposable data directory can be copied.
        await pool.end();
        pool = null;
        execFileSync(control, ["-D",cluster,"-m","fast","-w","stop"], {stdio:"pipe"});
        started=false;
        const backup=path.join(folder,"backup");
        cpSync(cluster,backup,{recursive:true,errorOnExist:true,force:false});
        cluster=path.join(folder,"restored");
        cpSync(backup,cluster,{recursive:true,errorOnExist:true,force:false});
        start();
      },
      parallelSessions: true,
      url: `postgresql://${user}:${password}@127.0.0.1:${port}/postgres`,
      query: (sql, args) => pool.query(sql, args),
      exec: (sql) => pool.query(sql),
      async transaction(callback) {
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          const value = await callback({
            exec: (sql) => client.query(sql),
            query: (sql, args) => client.query(sql, args),
          });
          await client.query("COMMIT");
          return value;
        } catch (err) {
          await client.query("ROLLBACK");
          throw err;
        } finally {
          client.release();
        }
      },
      close,
    };
  } catch (err) {
    const logPath = path.join(folder, "pg.log");
    const detail = !started && existsSync(logPath) ? readFileSync(logPath, "utf8") : "";
    await close();
    if (detail) throw new Error("Disposable PostgreSQL startup failed. " + detail, { cause: err });
    throw err;
  }
}
