import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, writeFileSync, statSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { spawnSync } from 'node:child_process';
import { saveConfig, loadConfig, configFile } from '../src/lib/config.js';
import { run } from '../src/cli/publish.js';

test('config creates owner-only file and safely replaces legacy readable file', () => {
  const dir=mkdtempSync(join(tmpdir(),'hs-config-security-'));
  writeFileSync(configFile(dir),'{"legacy":true}',{mode:0o644});
  saveConfig({...loadConfig(dir),selfhost:{uploadToken:'test-secret'}},dir);
  assert.equal(statSync(configFile(dir)).mode & 0o777,0o600);
  assert.equal(loadConfig(dir).legacy,true);
  assert.equal(loadConfig(dir).selfhost.uploadToken,'test-secret');
});

test('config accepts secret on stdin without displaying it and rejects ambiguous flags',async()=>{
  const configDir=mkdtempSync(join(tmpdir(),'hs-stdin-'));let output='';
  const deps={configDir,stdin:Readable.from(['test-secret\n']),stdout:{write:s=>output+=s},stderr:{write:s=>output+=s}};
  assert.equal(await run(['config','selfhost','--base-url','https://example.test','--token-stdin'],deps),0);
  assert.equal(loadConfig(configDir).selfhost.uploadToken,'test-secret');
  assert.doesNotMatch(output,/test-secret/);
  assert.equal(await run(['config','selfhost','--base-url','https://example.test','--token','other','--token-stdin'],deps),2);
});

test('deployment streams secret over SSH stdin, not argv or logs (mock executables)',()=>{
  const dir=mkdtempSync(join(tmpdir(),'hs-deploy-security-'));const bin=join(dir,'bin');mkdirSync(bin);
  const args=join(dir,'args'), payload=join(dir,'payload');
  const script=`#!/bin/bash\nprintf '%s\\n' "$0 $*" >> "$TEST_ARGS"\nif [ "$(basename "$0")" = ssh ] && [ "$2" = bash ]; then cat > "$TEST_PAYLOAD"; fi\nexit 0\n`;
  for(const command of ['docker','ssh','scp','curl','sleep']) writeFileSync(join(bin,command),script,{mode:0o755});
  const result=spawnSync('bash',['server/deploy.sh','user@example.test','8090','--token-stdin'],{cwd:new URL('..',import.meta.url),input:'test-deploy-secret\n',encoding:'utf8',env:{...process.env,PATH:`${bin}:${process.env.PATH}`,TEST_ARGS:args,TEST_PAYLOAD:payload,HTMLSHARE_SESSION_SECRET:'test-session-secret'}});
  assert.equal(result.status,0,result.stderr);
  assert.doesNotMatch(readFileSync(args,'utf8'),/test-deploy-secret|test-session-secret/);
  assert.doesNotMatch(result.stdout+result.stderr,/test-deploy-secret|test-session-secret/);
  const remote=readFileSync(payload,'utf8');assert.match(remote,/UPLOAD_TOKEN=test-deploy-secret/);assert.match(remote,/--env-file/);
  assert.equal(spawnSync('bash',['-n'],{input:remote}).status,0);
});
