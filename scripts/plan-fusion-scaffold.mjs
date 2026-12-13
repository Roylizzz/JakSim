#!/usr/bin/env node
/**
 * Expansion scaffold: fuse semantic topology then validate accounting before any mass compile.
 * Deliberately stops before compiling if pilot invariants are not proven.
 */
import { execFileSync } from 'node:child_process';
const run=(cmd,args)=>{console.log('$',cmd,args.join(' '));execFileSync(cmd,args,{stdio:'inherit'})};
run('uv',['run','--with','osmium','python','scripts/fuse-osm-pbf.py']);
run(process.execPath,['scripts/compile-fusion-expansion.mjs']);
run(process.execPath,['scripts/validate-fusion-expansion.mjs']);
