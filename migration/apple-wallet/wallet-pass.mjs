import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const field = (key, label, value) => ({key,label,value:String(value).trim()});
const value = v => typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '';
const optional = (key,label,v) => value(v) ? [field(key,label,v)] : [];
const opaque = v => /^[A-Za-z0-9_-]{24,128}$/.test(v ?? '');

// This is a server-only projection. Call with a fresh profile returned by the
// existing Firebase UID/email and roster-grant authorization, never a browser payload.
export function makePass({profile, serial, passTypeIdentifier, teamIdentifier, verificationToken, webServiceURL, authenticationToken}) {
  if (!profile || String(profile.status).trim().toLowerCase() !== 'active') throw Error('Active roster membership required');
  if (!opaque(serial)) throw Error('A stable, server-issued opaque serial is required');
  if (!/^pass\.[a-zA-Z0-9.-]+$/.test(passTypeIdentifier ?? '') || !/^[A-Z0-9]{10}$/.test(teamIdentifier ?? '')) throw Error('Apple pass identifiers required');
  const name=[value(profile.firstName),value(profile.lastName)].filter(Boolean).join(' ');
  const year=value(profile.year);
  if (!name || !/^20\d{2}$/.test(year)) throw Error('Verified name and roster year required');
  const membership=value(profile.membershipType)==='General'?'General member':value(profile.membershipType);
  const pass={
    formatVersion:1, passTypeIdentifier, teamIdentifier, serialNumber:serial,
    organizationName:'BoneShakers Social Club', description:'BoneShakers Social Club membership card',
    logoText:'BONESHAKERS SOCIAL CLUB', backgroundColor:'rgb(17,18,21)', foregroundColor:'rgb(244,244,243)', labelColor:'rgb(221,172,175)',
    sharingProhibited:true,
    generic:{
      headerFields:[field('status','STATUS','ACTIVE')],
      primaryFields:[field('member','MEMBER',name)],
      secondaryFields:[...optional('road','ROAD NAME',profile.roadName),...optional('office','POSITION',profile.currentOffice)],
      auxiliaryFields:[field('year','ROSTER YEAR',year),...optional('type','MEMBERSHIP',membership)],
      backFields:[...optional('since','MEMBER SINCE',profile.memberSince),...optional('number','MEMBER NUMBER',profile.memberNumber),field('policy','MEMBERSHIP VERIFICATION','Roster status may change. Verify through an authorized club representative.'),field('website','CLUB WEBSITE','https://boneshakerssocialclub.org/')]
    }
  };
  if(webServiceURL !== undefined || authenticationToken !== undefined) {
    const u = new URL(webServiceURL);
    if(u.protocol !== 'https:' || u.username || u.password || u.search || u.hash || !opaque(authenticationToken)) throw Error('HTTPS update service and opaque authentication token required');
    pass.webServiceURL=u.toString().replace(/\/$/,'');
    pass.authenticationToken=authenticationToken;
  }
  // No invented expiration (a roster year is not an expiration date).
  // QR is omitted until a server-owned token and authenticated verification route exist.
  if (verificationToken !== undefined) {
    if (!opaque(verificationToken)) throw Error('Opaque verification token required');
    pass.barcodes=[{format:'PKBarcodeFormatQR',message:'https://boneshakerssocialclub.org/verify-member/#t='+verificationToken,messageEncoding:'iso-8859-1',altText:'BSSC membership verification'}];
  }
  return pass;
}

export function manifestFor(files) {
  return Object.fromEntries(Object.keys(files).sort().map(name=>[name,createHash('sha1').update(files[name]).digest('hex')]));
}

// Explicit activation only. The certificate, key, and matching Apple WWDR
// intermediate stay on a private signing host. Never place them in GitHub Pages.
export async function signPass({pass, images, credentials, enabled=false}) {
  if (enabled !== true) throw Error('Wallet issuance is disabled pending Apple approval and private testing');
  const {certificate, privateKey, wwdrCertificate}=credentials??{};
  if (![certificate,privateKey,wwdrCertificate].every(p=>typeof p==='string' && p.length)) throw Error('Missing signing credentials');
  const filenames=Object.keys(images??{});
  if (!filenames.includes('icon.png') || filenames.some(n=>! /^(icon|logo|thumbnail)(@[23]x)?\.png$/.test(n))) throw Error('Valid Wallet PNG icon and image assets required');
  for(const n of filenames) if(!Buffer.isBuffer(images[n])||!images[n].subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) throw Error('Invalid PNG asset');
  const files={'pass.json':Buffer.from(JSON.stringify(pass)),...images};
  const manifest=Buffer.from(JSON.stringify(manifestFor(files)));
  const work=await mkdtemp(join(tmpdir(),'bssc-wallet-'));
  try {
    for(const [n,b] of Object.entries(files)) await writeFile(join(work,n),b,{mode:0o600});
    await writeFile(join(work,'manifest.json'),manifest,{mode:0o600});
    await exec('openssl',['smime','-sign','-binary','-in','manifest.json','-signer',resolve(certificate),'-inkey',resolve(privateKey),'-certfile',resolve(wwdrCertificate),'-outform','DER','-out','signature'],{cwd:work,timeout:15000});
    await exec('zip',['-q','-X','pass.pkpass',...Object.keys(files),'manifest.json','signature'],{cwd:work,timeout:15000});
    return await readFile(join(work,'pass.pkpass'));
  } finally { await rm(work,{recursive:true,force:true}); }
}
