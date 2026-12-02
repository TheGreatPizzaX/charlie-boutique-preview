'use strict';
const {spawnSync}=require('node:child_process');
if(process.env.CF_PAGES_BRANCH!=='club-p2-invite')throw Error('Unexpected build branch');
// Use Git's existing checkout credentials only. Do not read or print credentials,
// fetch objects, alter Git configuration, or pass a token to the runtime.
const result=spawnSync('git',['ls-remote','--exit-code','https://github.com/TheGreatPizzaX/charlie-boutique.git','refs/heads/staging/v052-private-store'],{
  stdio:'ignore',timeout:15000,env:{...process.env,GIT_TERMINAL_PROMPT:'0',GIT_TRACE:'0',GIT_CURL_VERBOSE:'0'}
});
console.log(result.status===0?'CB_NATIVE_PRIVATE_REF_AVAILABLE':'CB_NATIVE_PRIVATE_REF_UNAVAILABLE');
process.exitCode=1;
