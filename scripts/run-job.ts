/** Run a job from the command line: `npm run briefing`, `npm run monitor`, `npm run radar`. */
import { isJobName, JOBS } from "../src/lib/jobs";
import { getStore } from "../src/lib/store";

const name = process.argv[2] ?? "";
if (!isJobName(name)) {
  console.error(`Unknown job "${name}". Jobs: ${Object.keys(JOBS).join(", ")}`);
  process.exit(1);
}
const result = await JOBS[name](getStore());
console.log(JSON.stringify(result, null, 2));
