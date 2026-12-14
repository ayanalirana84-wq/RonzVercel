// /api/projects.js
// Serverless proxy that reads VERCEL_TOKEN from environment variables (with pre-configured fallback)
// and fetches all projects + latest production deployment URLs with auto-pagination.

const DEFAULT_TOKEN = "Vcp_6lSLtd9sFD91zkiBYEjimgRNk7TPoN9oGPTCJ9lKDydmdzCfU92soRt8";

function resolveLiveUrl(project) {
  // 1. Check custom or alias domains on latest production deployment
  const prod = project.latestDeployments && project.latestDeployments.find(d => d.target === 'production');
  if (prod) {
    if (Array.isArray(prod.alias) && prod.alias.length > 0) {
      const preferred = prod.alias.find(a => !a.endsWith('.vercel.app')) || prod.alias[0];
      return preferred.startsWith('http') ? preferred : `https://${preferred}`;
    }
    if (prod.url) {
      return prod.url.startsWith('http') ? prod.url : `https://${prod.url}`;
    }
  }

  // 2. Check project targets.production.alias if available
  const targetAlias = project.targets && project.targets.production && project.targets.production.alias;
  if (Array.isArray(targetAlias) && targetAlias.length > 0) {
    const host = targetAlias[0];
    return host.startsWith('http') ? host : `https://${host}`;
  }

  // 3. Default Vercel project domain fallback
  return `https://${project.name}.vercel.app`;
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const token = (process.env.VERCEL_TOKEN || DEFAULT_TOKEN || '').trim();
  if (!token) {
    return res.status(500).json({
      error: 'VERCEL_TOKEN is not configured.',
      hint: 'Add VERCEL_TOKEN in Vercel Project Settings -> Environment Variables.'
    });
  }

  const teamId = (req.query.teamId || process.env.VERCEL_TEAM_ID || '').trim();
  const includeHidden = req.query.includeHidden === '1' || req.query.includeHidden === 'true';

  const allProjects = [];
  let until = null;
  let pages = 0;
  const maxPages = 25; // Supports up to 2,500 projects cleanly

  try {
    while (pages < maxPages) {
      pages += 1;
      const params = new URLSearchParams({ limit: '100' });
      if (teamId) params.set('teamId', teamId);
      if (until) params.set('until', String(until));

      const endpoint = `https://api.vercel.com/v9/projects?${params.toString()}`;
      const response = await fetch(endpoint, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        return res.status(response.status).json({
          error: `Vercel API returned ${response.status}`,
          details: errText.slice(0, 300)
        });
      }

      const data = await response.json();
      const batch = Array.isArray(data.projects) ? data.projects : [];
      if (batch.length === 0) break;

      allProjects.push(...batch);

      const nextUntil = data.pagination && data.pagination.next;
      if (!nextUntil || batch.length < 100) break;
      until = nextUntil;
    }

    const formatted = allProjects
      .map((proj) => {
        const latestProd = proj.latestDeployments && proj.latestDeployments.find(d => d.target === 'production');
        const latestAny = proj.latestDeployments && proj.latestDeployments[0];
        const activeDeploy = latestProd || latestAny || null;

        const name = proj.name || 'untitled';
        const isHidden = /(?:^|[-_])(hide|hidden|draft|test)(?:$|[-_])/i.test(name);

        return {
          id: proj.id,
          name,
          url: resolveLiveUrl(proj),
          framework: proj.framework || 'static',
          updatedAt: (activeDeploy && activeDeploy.createdAt) || proj.updatedAt || proj.createdAt || Date.now(),
          readyState: (activeDeploy && (activeDeploy.readyState || activeDeploy.state)) || 'READY',
          isHidden
        };
      })
      .filter((item) => includeHidden || !item.isHidden)
      .sort((a, b) => b.updatedAt - a.updatedAt);

    return res.status(200).json({
      ok: true,
      count: formatted.length,
      syncedAt: Date.now(),
      projects: formatted
    });
  } catch (err) {
    return res.status(500).json({
      error: 'Failed to fetch projects from Vercel',
      message: err && err.message ? err.message : 'Unknown error'
    });
  }
};
