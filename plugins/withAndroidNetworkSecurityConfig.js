const {
  AndroidConfig,
  withAndroidManifest,
  withDangerousMod,
} = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const NETWORK_SECURITY_CONFIG_FILENAME = 'network_security_config.xml';

/**
 * Android's network_security_config.xml <domain-config> only supports exact hostnames
 * and DNS suffixes — it has no CIDR syntax for RFC 1918 LAN IPs (10.0.0.0/8,
 * 172.16.0.0/12, 192.168.0.0/16) that self-hosters commonly use at home.
 *
 * We permit cleartext at the Android OS layer with system trust anchors only, and
 * strictly enforce HTTPS for all public hosts in the app's server URL validator so
 * cleartext is only ever sent to local/private addresses.
 */
const NETWORK_SECURITY_CONFIG_XML = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="true">
    <trust-anchors>
      <certificates src="system" />
    </trust-anchors>
  </base-config>
</network-security-config>
`;

/** @type {import('@expo/config-plugins').ConfigPlugin} */
function withAndroidNetworkSecurityConfig(config) {
  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const xmlDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'res',
        'xml',
      );
      await fs.promises.mkdir(xmlDir, { recursive: true });
      await fs.promises.writeFile(
        path.join(xmlDir, NETWORK_SECURITY_CONFIG_FILENAME),
        NETWORK_SECURITY_CONFIG_XML,
        'utf8',
      );
      return modConfig;
    },
  ]);

  config = withAndroidManifest(config, (modConfig) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(
      modConfig.modResults,
    );
    application.$['android:networkSecurityConfig'] =
      '@xml/network_security_config';
    return modConfig;
  });

  return config;
}

withAndroidNetworkSecurityConfig.NETWORK_SECURITY_CONFIG_XML =
  NETWORK_SECURITY_CONFIG_XML;

module.exports = withAndroidNetworkSecurityConfig;
