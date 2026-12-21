import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";

const root = resolve(process.cwd());
const sourceRoot = join(root, "src");

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

function fail(message) {
  console.error(`FAIL: ${message}`);
  process.exitCode = 1;
}

const sourceFiles = walk(sourceRoot);
const tsxFiles = sourceFiles.filter(file => extname(file) === ".tsx");
const cssFiles = sourceFiles.filter(file => extname(file) === ".css");
const sourceText = sourceFiles
  .filter(file => [".ts", ".tsx", ".css"].includes(extname(file)))
  .map(file => readFileSync(file, "utf8"))
  .join("\n");

const routesPath = join(sourceRoot, "app", "routes", "AppRoutes.tsx");
const routesText = readFileSync(routesPath, "utf8");
const routes = [...routesText.matchAll(/<Route\s+path="([^"]+)"/g)]
  .map(match => match[1])
  .filter(route => route !== "*");

const routeMatches = link => routes.some(route => {
  const pattern = `^${route.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\\:[^/]+/g, "[^/]+")}$`;
  return new RegExp(pattern).test(link);
});

const staticLinks = new Set();
for (const file of tsxFiles) {
  const text = readFileSync(file, "utf8");
  for (const match of text.matchAll(/(?:to=|navigate\()["'](\/[^"']+)/g)) {
    const link = match[1].split(/[?#]/)[0];
    if (!link.includes("${") && !link.includes(":")) staticLinks.add(link);
  }
}

const unmatchedLinks = [...staticLinks].filter(link => !routeMatches(link));
if (unmatchedLinks.length) fail(`Unmatched internal links: ${unmatchedLinks.join(", ")}`);

const routeEntries = [...routesText.matchAll(/<Route\s+path="([^"]+)"\s+element=\{([^\n]+)\}\s*\/>/g)];
const navigableStaticRoutes = routeEntries
  .filter(([, route, element]) => route !== "*" && !route.includes(":") && !element.includes("<Navigate"))
  .map(([, route]) => route);
const sourceOutsideRouteMap = sourceFiles
  .filter(file => [".ts", ".tsx"].includes(extname(file)) && file !== routesPath)
  .map(file => readFileSync(file, "utf8"))
  .join("\n");
const unexposedRoutes = navigableStaticRoutes.filter(route => !sourceOutsideRouteMap.includes(route));
if (unexposedRoutes.length) fail(`Routed pages without a visible navigation entry: ${unexposedRoutes.join(", ")}`);

const requiredFlowEntries = [
  ["customer saved addresses", join(sourceRoot, "features", "bookings", "pages", "CustomerServiceBookingsPage.tsx"), "/addresses"],
  ["customer support", join(sourceRoot, "features", "bookings", "pages", "CustomerServiceBookingsPage.tsx"), "/support/tickets"],
  ["provider earnings", join(sourceRoot, "features", "provider", "pages", "SellerServiceProfilePage.tsx"), "/seller/earnings"],
  ["provider support", join(sourceRoot, "features", "provider", "pages", "SellerServiceProfilePage.tsx"), "/seller/support/tickets"],
  ["provider verification", join(sourceRoot, "features", "provider", "pages", "SellerServiceProfilePage.tsx"), "/seller/verification"],
  ["complaint-manager workspace", join(sourceRoot, "features", "catalog", "pages", "ServiceMarketplacePage.tsx"), "/complaint-management"],
];
for (const [label, file, route] of requiredFlowEntries) {
  if (!readFileSync(file, "utf8").includes(route)) fail(`Missing ${label} flow entry (${route}).`);
}

const roleSource = readFileSync(join(sourceRoot, "lib", "jwtAuth.ts"), "utf8");
for (const alias of ["customer", "service_provider", "complaint-manager"]) {
  if (!roleSource.includes(alias)) fail(`Missing authentication role alias normalization for ${alias}.`);
}

const appSource = readFileSync(join(sourceRoot, "app", "App.tsx"), "utf8");
if (appSource.includes('<main id="main-content"')) fail("App shell must not nest a main landmark around routed pages.");

if (!routesText.includes('<Route path="*" element={<NotFoundPage />}')) fail("Wildcard route must render NotFoundPage.");
if (!existsSync(join(root, "public", "favicon.svg"))) fail("Missing public/favicon.svg.");
if (!sourceText.includes("AppErrorBoundary")) fail("Missing application error boundary.");
if (!sourceText.includes("PageMetadata")) fail("Missing route-aware page metadata.");
if (!sourceText.includes("qp-skip-link")) fail("Missing keyboard skip link.");
if (/homeease|quikpro-speed-logo|linear-gradient|radial-gradient|conic-gradient/i.test(sourceText)) fail("Stale branding or a forbidden gradient remains in source.");
if (/\/react\/api\/commerce\//i.test(sourceText)) fail("A removed commerce API namespace remains in the frontend.");

const mediaQueryCount = cssFiles.reduce((count, file) => count + (readFileSync(file, "utf8").match(/@media/g) || []).length, 0);
if (mediaQueryCount < 25) fail(`Responsive coverage unexpectedly low (${mediaQueryCount} media queries).`);

const referencedAssets = [
  join(sourceRoot, "assets", "quikpro-logo-optimized.png"),
  join(sourceRoot, "assets", "quikpro-hero-optimized.jpg"),
];
for (const asset of referencedAssets) {
  if (!existsSync(asset)) fail(`Missing optimized asset: ${relative(root, asset)}`);
}

if (!process.exitCode) {
  console.log(`Frontend audit passed: ${routes.length} routes, ${staticLinks.size} static links, ${mediaQueryCount} responsive rulesets.`);
  console.log(`Checked ${tsxFiles.length} TSX components and ${cssFiles.length} stylesheets.`);
  console.log(`Optimized assets: ${referencedAssets.map(asset => `${relative(root, asset)} (${Math.round(statSync(asset).size / 1024)} KB)`).join(", ")}`);
}

