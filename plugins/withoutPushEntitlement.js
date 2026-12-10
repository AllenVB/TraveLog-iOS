// Listed first in app.json: mods run last-registered-first, so this runs after expo-notifications.
// TraveLog only schedules local notifications. expo-notifications adds the remote push
// entitlement by default; dropping it keeps the App ID free of an unused Push capability.
const { withEntitlementsPlist } = require('expo/config-plugins');

module.exports = function withoutPushEntitlement(config) {
  return withEntitlementsPlist(config, (cfg) => {
    delete cfg.modResults['aps-environment'];
    return cfg;
  });
};
