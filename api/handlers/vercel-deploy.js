// handlers/vercel-deploy — Automatic & manual Vercel Deploy Hook integration.
// Lives outside capabilities/, core/, engine/, and setup/ to preserve motor boundaries.

if (typeof PROP_MANIFEST !== 'undefined' && Array.isArray(PROP_MANIFEST)) {
  if (!PROP_MANIFEST.some(function (entry) { return entry && entry.name === 'VERCEL_DEPLOY_HOOK_URL'; })) {
    PROP_MANIFEST.push({
      name: 'VERCEL_DEPLOY_HOOK_URL',
      required: false,
      secret: true,
      source: 'manual',
      generator: null,
      note: 'Vercel Deploy Hook URL (POST) to trigger a storefront rebuild after admin changes',
    });
  }
}

var VERCEL_DEPLOY_COOLDOWN_KEY_ = 'vercel:deploy:cooldown';
var VERCEL_DEPLOY_DEFAULT_COOLDOWN_SEC_ = 60;
var VERCEL_DEPLOY_MAX_CACHE_TTL_SEC_ = 21600;

function isVercelAutoDeployEnabled_() {
  var raw = Props.get('VERCEL_AUTO_DEPLOY');
  if (raw === null) return true;
  var normalized = String(raw).trim().toLowerCase();
  return normalized !== 'false' && normalized !== '0';
}

function getVercelDeployCooldownSec_() {
  var raw = Props.get('VERCEL_DEPLOY_COOLDOWN_SEC');
  if (raw === null) return VERCEL_DEPLOY_DEFAULT_COOLDOWN_SEC_;
  var parsed = Number(String(raw).trim());
  if (!isFinite(parsed) || parsed < 0) return VERCEL_DEPLOY_DEFAULT_COOLDOWN_SEC_;
  return Math.min(Math.floor(parsed), VERCEL_DEPLOY_MAX_CACHE_TTL_SEC_);
}

function triggerVercelDeploy_(reason, opts) {
  var force = Boolean(opts && opts.force);
  var url = Props.get('VERCEL_DEPLOY_HOOK_URL');

  if (!url) {
    return {
      triggered: false,
      status: 0,
      reason: 'VERCEL_DEPLOY_HOOK_URL not configured',
      throttled: false,
    };
  }

  var trimmedUrl = String(url).trim();
  if (trimmedUrl.indexOf('https://') !== 0) {
    console.warn('[vercel-deploy] Invalid VERCEL_DEPLOY_HOOK_URL: must start with https://');
    return {
      triggered: false,
      status: 0,
      reason: 'Invalid VERCEL_DEPLOY_HOOK_URL (must start with https://)',
      throttled: false,
    };
  }

  if (!force && !isVercelAutoDeployEnabled_()) {
    return {
      triggered: false,
      status: 0,
      reason: 'Auto deploy disabled (VERCEL_AUTO_DEPLOY=false)',
      throttled: false,
    };
  }

  var cooldownSec = getVercelDeployCooldownSec_();
  var cache = null;
  try {
    cache = CacheService.getScriptCache();
  } catch (cacheErr) {
    cache = null;
  }

  if (!force && cooldownSec > 0 && cache) {
    try {
      if (cache.get(VERCEL_DEPLOY_COOLDOWN_KEY_) !== null) {
        return {
          triggered: false,
          status: 0,
          reason: 'Throttled by deploy cooldown (' + cooldownSec + 's)',
          throttled: true,
        };
      }
    } catch (readErr) {
      // Ignore cache read failure and attempt deploy.
    }
  }

  try {
    var resp = UrlFetchApp.fetch(trimmedUrl, {
      method: 'post',
      muteHttpExceptions: true,
      followRedirects: true,
    });
    var status = Number(resp.getResponseCode()) || 0;
    if (status >= 200 && status < 300) {
      if (cooldownSec > 0 && cache) {
        try {
          cache.put(VERCEL_DEPLOY_COOLDOWN_KEY_, '1', cooldownSec);
        } catch (putErr) {
          // Ignore cache write failure after successful trigger.
        }
      }
      return {
        triggered: true,
        status: status,
        reason: String(reason || 'ok'),
        throttled: false,
      };
    }
    console.error('[vercel-deploy] Hook returned HTTP ' + status + ' (' + String(reason || '') + ')');
    return {
      triggered: false,
      status: status,
      reason: 'Vercel deploy hook returned HTTP ' + status,
      throttled: false,
    };
  } catch (err) {
    var msg = String((err && err.message) || err);
    console.error('[vercel-deploy] Fetch failed (' + String(reason || '') + '): ' + msg);
    return {
      triggered: false,
      status: 0,
      reason: msg,
      throttled: false,
    };
  }
}

function handleVercelAutoDeployEvent_(ctx) {
  var resourceId = ctx && ctx.resource && ctx.resource.id ? String(ctx.resource.id) : '';
  if (!resourceId || resourceId.charAt(0) === '_') return;
  var action = ctx && ctx.action ? String(ctx.action) : 'write';
  triggerVercelDeploy_(resourceId + ':' + action, { force: false });
}

if (typeof onEvent_ === 'function') {
  onEvent_('afterCreate', handleVercelAutoDeployEvent_);
  onEvent_('afterUpdate', handleVercelAutoDeployEvent_);
  onEvent_('afterDelete', handleVercelAutoDeployEvent_);
  onEvent_('afterReorder', handleVercelAutoDeployEvent_);
}

function handleVercelDeploy(payload) {
  var force = !(payload && payload.force === false);
  return triggerVercelDeploy_('manual', { force: force });
}
