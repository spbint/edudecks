import { expect, it, vi } from "vitest";
import { loadFamilyMediaManager } from "./mediaManager.server";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/familyEvidence", () => ({ FAMILY_EVIDENCE_STORAGE_BUCKET: "evidence" }));

const path = "family/f1/learner/l1/evidence/e1/photo.jpg";
function fixture(change: Record<string,string> = {}, member = true) {
  const sign = vi.fn().mockResolvedValue({data: {signedUrl:"fictional-preview"}});
  const tables: Record<string,unknown[]> = {
    family_media_assets: [{id:"a1", family_id:"f1",learner_id:"l1",evidence_entry_id:"e1",object_path:path,...change}],
    evidence_entries: [{id:"e1",family_id:"f1",learner_id:"l1",title:"Sample"}],
    learners: [{id:"l1",first_name:"Example"}],
  };
  const from = vi.fn((name:string) => ({
    data: tables[name] ?? [], select(){return this}, eq(){return this}, in(){return this},
    order(){return this}, maybeSingle(){return {data:member ? {id:"m1"} : null}},
  }));
  const args = {userId:"u1", familyId:"f1", authenticatedClient:{from},
    adminClient:{from, storage:{from:()=>({createSignedUrl:sign})}}};
  return {sign, from, load:()=>loadFamilyMediaManager(args as unknown as Parameters<typeof loadFamilyMediaManager>[0])};
}
it("requests a ten-minute preview for the matching record",async()=>{
  const t=fixture();
  expect((await t.load()).items[0].previewUrl).toBe("fictional-preview");
  expect(t.sign).toHaveBeenCalledWith(path,600);
});
it("stops before privileged reads without membership",async()=>{
  const t=fixture({},false);
  await expect(t.load()).rejects.toThrow("family_media_forbidden");
  expect(t.from).toHaveBeenCalledTimes(1);
  expect(t.sign).not.toHaveBeenCalled();
});
it.each([{family_id:"f2"},{learner_id:"l2"},{evidence_entry_id:"e2"},
  {object_path:path.replace("f1","f2")},{object_path:path.replace("l1","l2")},
  {object_path:path.replace("e1","e2")},{object_path:path.replace("photo.jpg","")}])
("omits mismatched media %j",async change=>{
  const t=fixture(change);
  expect((await t.load()).items).toEqual([]);
  expect(t.sign).not.toHaveBeenCalled();
});
it("retains the record without a URL if signing fails",async()=>{
  const t=fixture();
  t.sign.mockResolvedValue({error:{message:"unavailable"}});
  expect((await t.load()).items[0]).toMatchObject({previewUrl:null,previewAvailable:false});
});
