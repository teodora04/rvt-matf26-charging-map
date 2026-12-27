// TODO: send every file in web/ to the website's S3 bucket, so the page can be opened from the bucket.
//   - PutObjectCommand from @aws-sdk/client-s3 (already in package.json), one call per file
//   - every file needs the right ContentType (text/html, text/css, text/javascript):
//     without it the browser downloads index.html instead of showing it
//   - MiniStack wants the bucket name in the path: new S3Client({ forcePathStyle: true })
//   - at the end, print the address of the page, with ?api=<the API's URL> (see npm run url)
// Run it with: ./bin/npm run upload

//console.log("TODO: scripts/upload-web.js is not written yet");

import { readdir, readFile } from "node:fs/promises";
import { execSync } from "node:child_process";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const BUCKET = process.env.WEB_BUCKET || "ev-chargers-local";
const CONTENT_TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };

const s3 = new S3Client({ forcePathStyle: Boolean(process.env.AWS_ENDPOINT_URL) });

for (const file of await readdir("web")) {
  const extension = file.slice(file.lastIndexOf("."));

  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: file,
      Body: await readFile(`web/${file}`),
      ContentType: CONTENT_TYPES[extension] ?? "application/octet-stream",
    }),
  );

  console.log("Uploaded", file);
}

let apiUrl = "<API URL from npm run url>";
try {
  const out = execSync("npm run -s url", { encoding: "utf8" });
  const match = out.match(/https?:\/\/\S+/);
  if (match) apiUrl = match[0];
} catch {
  // Ostaje placeholder ako API Gateway trenutno ne vraća adresu
}

console.log(`Open http://${BUCKET}.s3-website.localhost:4566/index.html?api=${apiUrl}`);