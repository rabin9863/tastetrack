import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { exportArchive, restoreArchive, verifyArchive } from "../scripts/firestore-backup.mjs";

async function testArchive(t) {
  const dir = await mkdtemp(join(tmpdir(), "tastetrack-backup-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return { archive: join(dir, "backup"), key: randomBytes(32) };
}

const timestamp = "2026-11-27T01:02:03.123456Z";
const documentRoot = (projectId) => "projects/" + projectId + "/databases/(default)/documents";
const stageSource = "demo-backup-source";

function mockSource(projectId = stageSource) {
  const requests = [];
  const root = documentRoot(projectId);
  const request = async (path, body) => {
    requests.push({ path, body });
    if (path === ":listCollectionIds") {
      return body.pageToken ? {collectionIds:["empty"]} : {collectionIds:["cafes"],nextPageToken:"roots-next"};
    }
    if (path.startsWith("/cafes?")) {
      const params = new URLSearchParams(path.split("?")[1]);
      if (params.has("pageToken")) return { documents: [{ name: root + "/cafes/missing" }] };
      return { documents: [{ name: root + "/cafes/empty-data", createTime: timestamp, updateTime: timestamp }], nextPageToken: "docs-next" };
    }
    if (path === "/cafes/missing:listCollectionIds") return { collectionIds: ["orders"] };
    if (path.startsWith("/cafes/missing/orders?")) return { documents: [
      { name: root + "/cafes/missing/orders/one", fields: { money: { integerValue: "9223372036854775807" } }, createTime: timestamp, updateTime: timestamp },
    ] };
    if (path.endsWith(":listCollectionIds") || path.startsWith("/empty?")) return {};
    throw new Error("Unexpected test request.");
  };
  return { projectId, request, requests };
}

test("logical export propagates one read time and captures pagination, empty collections and missing parents", async (t) => {
  const { archive, key } = await testArchive(t);
  const client = mockSource();
  const summary = await exportArchive(client, archive, key, {pageSize:1, readTime:timestamp});
  assert.deepEqual(summary, {projectId:stageSource,readTime:timestamp,collections:3,documents:2});
  assert.deepEqual(await verifyArchive(archive, key), summary);
  for (const {path, body} of client.requests) {
    if (body) {
      assert.equal(body.readTime, timestamp);
      assert.equal(body.pageSize, 1);
    } else {
      const params = new URLSearchParams(path.split("?")[1]);
      assert.equal(params.get("readTime"), timestamp);
      assert.equal(params.get("pageSize"), "1");
      assert.equal(params.get("showMissing"), "true");
    }
  }
  assert.ok(client.requests.some(({body}) => body?.pageToken === "roots-next"));
  assert.ok(client.requests.some(({path}) => path.includes("pageToken=docs-next")));
  assert.ok(client.requests.some(({path}) => path === "/cafes/missing:listCollectionIds"));
  assert.equal((await readFile(join(archive, "firestore.enc"))).includes(Buffer.from("9223372036854775807")), false);
});

test("an interrupted or invalid descendant listing prevents a complete manifest", async (t) => {
  const { archive, key } = await testArchive(t);
  const source = mockSource();
  const interrupted = { ...source, request(path, body) {
    if (path === "/cafes/missing:listCollectionIds") throw new Error("Disconnected.");
    return source.request(path, body);
  }};
  await assert.rejects(exportArchive(interrupted, archive, key), /Disconnected/);
  await assert.rejects(verifyArchive(archive, key), {code:"ENOENT"});
  const missingChild = { ...source, request(path, body) {
    return path === "/cafes/missing:listCollectionIds" ? {} : source.request(path, body);
  }};
  const otherArchive = archive + "-missing";
  await assert.rejects(exportArchive(missingChild, otherArchive, key), /missing parent without descendants/);
  await assert.rejects(verifyArchive(otherArchive, key), {code:"ENOENT"});
});

test("ciphertext corruption, wrong keys and missing manifests prevent restore writes", async (t) => {
  const { archive, key } = await testArchive(t);
  const source=mockSource();
  await exportArchive(source, archive, key);
  let calls=0;
  const destination={projectId:"demo-backup-destination",request(){calls++;}};
  await assert.rejects(restoreArchive({...destination,projectId:source.projectId}, archive, key), /isolated project ID/);
  await assert.rejects(restoreArchive(destination, archive, randomBytes(32)));
  const file = join(archive, "firestore.enc");
  const bytes = await readFile(file);
  bytes[0] ^= 1;
  await writeFile(file, bytes);
  await assert.rejects(restoreArchive(destination, archive, key));
  await rm(join(archive,"manifest.json"));
  await assert.rejects(restoreArchive(destination, archive, key), {code:"ENOENT"});
  assert.equal(calls,0);
});

test("restores Firestore value types and a missing-parent subcollection in the emulator, then resumes safely", {
  skip: !/^127[.]0[.]0[.]1:[0-9]+$/.test(process.env.FIRESTORE_EMULATOR_HOST ?? ""),
}, async (t) => {
  const { archive, key } = await testArchive(t);
  const suffix = randomBytes(4).toString("hex");
  function emulatorClient(projectId) {
    const root = documentRoot(projectId);
    const request = async (path, body, allowMissing = false) => {
      const response = await fetch("http://" + process.env.FIRESTORE_EMULATOR_HOST + "/v1/" + root + path, {
        headers: {Authorization:"Bearer owner", "Content-Type":"application/json"},
        method: body ? "POST" : "GET", body: body && JSON.stringify(body),
      });
      if (response.status === 404 && allowMissing) return null;
      assert.equal(response.ok, true, path + " " + response.status);
      return response.json();
    };
    return {root, projectId, request};
  }
  const source = emulatorClient("demo-backup-src-" + suffix);
  const destination = emulatorClient("demo-backup-dst-" + suffix);
  const fields = {
    int:{integerValue:"9223372036854775807"}, stamp:{timestampValue:timestamp}, binary:{bytesValue:"AAEC/w=="},
    point:{geoPointValue:{latitude:27.7, longitude:85.3}}, double:{doubleValue:1.5}, nan:{doubleValue:"NaN"},
    yes:{booleanValue:true}, none:{nullValue:null}, own:{referenceValue:source.root + "/cafes/absent"},
    external:{referenceValue:"projects/demo-other-system/databases/(default)/documents/x/y"},
    entries:{arrayValue:{values:[{mapValue:{fields:{label:{stringValue:"नेपाली Café"}}}},{integerValue:"9007199254740993"}]}},
  };
  await source.request(":commit",{writes:[
    {update:{name:source.root + "/cafes/regular",fields},
      updateTransforms:[{fieldPath:"recordedAt",setToServerValue:"REQUEST_TIME"}]},
    {update:{name:source.root + "/cafes/absent/orders/child",fields:{cafeId:{stringValue:"absent"}}}},
  ]});
  const summary = await exportArchive(source, archive, key, {pageSize:1});
  assert.equal(summary.documents,2);
  assert.equal(summary.collections,2);
  let commits=0;
  await assert.rejects(restoreArchive({...destination,request(path,...args) {
    if (path === ":commit" && ++commits === 2) throw new Error("Interrupted restore.");
    return destination.request(path,...args);
  }}, archive, key), /Interrupted restore/);
  const resumed=await restoreArchive(destination,archive,key);
  assert.equal(resumed.created,1);
  assert.equal(resumed.unchanged,1);
  assert.equal((await restoreArchive(destination,archive,key)).created,0);
  assert.equal(await destination.request("/cafes/absent",undefined,true),null);
  assert.ok(await destination.request("/cafes/absent/orders/child"));
  const original = (await source.request("/cafes/regular")).fields;
  const restored = (await destination.request("/cafes/regular")).fields;
  assert.deepEqual(restored,{...original,own:{referenceValue:destination.root + "/cafes/absent"}});
  await destination.request(":commit", { writes: [{ update: {
    name: destination.root + "/cafes/regular", fields: { changed:{booleanValue:true} },
  }}]});
  await assert.rejects(restoreArchive(destination,archive,key), /was not overwritten/);
  assert.deepEqual((await destination.request("/cafes/regular")).fields, {changed:{booleanValue:true}});
});
