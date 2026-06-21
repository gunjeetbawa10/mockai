import express, { type Express } from "express";
import cors from "cors";
import { getRequestLogs } from "./logger.js";
import type { MockResource } from "./types.js";
import { buildRouteInfo } from "./openapi.js";

interface DashboardContext {
  getResources: () => MockResource[];
  getProjectMeta: () => Record<string, unknown>;
  apiBaseUrl: string;
}

function dashboardHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>mockai dashboard</title>
  <style>
    :root { color-scheme: dark; font-family: Inter, system-ui, sans-serif; }
    body { margin: 0; background: #0b1020; color: #e5e7eb; }
    header { padding: 24px 32px; border-bottom: 1px solid #1f2937; background: #111827; }
    h1 { margin: 0 0 8px; font-size: 28px; }
    p { margin: 0; color: #9ca3af; }
    main { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; padding: 24px 32px; }
    section { background: #111827; border: 1px solid #1f2937; border-radius: 16px; padding: 20px; }
    h2 { margin-top: 0; font-size: 18px; }
    code, pre { background: #0f172a; border-radius: 8px; }
    code { padding: 2px 6px; }
    pre { padding: 12px; overflow: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 8px; border-bottom: 1px solid #1f2937; }
    .status-2xx { color: #34d399; }
    .status-4xx { color: #fbbf24; }
    .status-5xx { color: #f87171; }
    .route { margin-bottom: 10px; }
    @media (max-width: 960px) { main { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <header>
    <h1>mockai dashboard</h1>
    <p id="subtitle">Live mock API overview</p>
  </header>
  <main>
    <section>
      <h2>Active routes</h2>
      <div id="routes"></div>
    </section>
    <section>
      <h2>Project</h2>
      <pre id="project"></pre>
    </section>
    <section style="grid-column: 1 / -1;">
      <h2>Request log</h2>
      <table>
        <thead>
          <tr><th>Time</th><th>Method</th><th>Path</th><th>Status</th><th>Duration</th></tr>
        </thead>
        <tbody id="logs"></tbody>
      </table>
    </section>
  </main>
  <script>
    async function refresh() {
      const [routesRes, logsRes, projectRes] = await Promise.all([
        fetch('/api/routes'),
        fetch('/api/logs'),
        fetch('/api/project'),
      ]);
      const routes = await routesRes.json();
      const logs = await logsRes.json();
      const project = await projectRes.json();
      document.getElementById('subtitle').textContent = project.apiBaseUrl || 'Live mock API overview';
      document.getElementById('routes').innerHTML = routes.map(function(route) {
        return '<div class="route"><code>' + route.method + '</code> ' + route.url + ' <span style="color:#9ca3af">(' + route.action + ')</span></div>';
      }).join('');
      document.getElementById('project').textContent = JSON.stringify(project, null, 2);
      document.getElementById('logs').innerHTML = logs.map(function(entry) {
        var cls = entry.status >= 500 ? 'status-5xx' : entry.status >= 400 ? 'status-4xx' : 'status-2xx';
        return '<tr><td>' + entry.timestamp + '</td><td>' + entry.method + '</td><td>' + entry.path + '</td><td class="' + cls + '">' + entry.status + '</td><td>' + entry.durationMs + 'ms</td></tr>';
      }).join('');
    }
    refresh();
    setInterval(refresh, 2000);
  </script>
</body>
</html>`;
}

export function createDashboardApp(context: DashboardContext): Express {
  const app = express();
  app.use(cors());

  app.get("/", (_req, res) => {
    res.type("html").send(dashboardHtml());
  });

  app.get("/api/routes", (_req, res) => {
    const resources = context.getResources();
    const routes = buildRouteInfo(resources).map((route) => ({
      ...route,
      url: `${context.apiBaseUrl}${route.path}`,
    }));
    res.json(routes);
  });

  app.get("/api/logs", (_req, res) => {
    res.json(getRequestLogs(100));
  });

  app.get("/api/project", (_req, res) => {
    res.json({
      apiBaseUrl: context.apiBaseUrl,
      ...context.getProjectMeta(),
    });
  });

  return app;
}
