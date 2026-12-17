const required = process.argv.at(2);

if (process.platform !== required) {
  console.error(
    `This build runs on ${required} only, and this machine is ${process.platform}.`
  );
  process.exitCode = 1;
}
