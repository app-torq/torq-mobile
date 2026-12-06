import { NETWORK_SECURITY_CONFIG_XML } from './withAndroidNetworkSecurityConfig';

describe('withAndroidNetworkSecurityConfig', () => {
  it('defines a valid network-security-config XML trusting system anchors', () => {
    expect(NETWORK_SECURITY_CONFIG_XML).toContain('<network-security-config>');
    expect(NETWORK_SECURITY_CONFIG_XML).toContain('cleartextTrafficPermitted="true"');
    expect(NETWORK_SECURITY_CONFIG_XML).toContain('<certificates src="system" />');
    expect(NETWORK_SECURITY_CONFIG_XML).not.toContain('<certificates src="user"');
  });
});
