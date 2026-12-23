import "./env";
import { clearDemo } from "../src/lib/demo";
console.log(`✓ ${await clearDemo()} demo photos removed`);
process.exit(0);
