/**
 * Creates a shieldFromIdentity state transition, moving credits from an identity balance
 * into the shielded pool
 *
 * The returned state transition is already signed with the supplied key
 *
 * @param sdk {DashPlatformSDK}
 * @param amount {bigint}
 * @param identity {IdentityWASM}
 * @param signingKey {IdentityPublicKeyWASM}
 * @param privateKey {PrivateKeyWASM}
 * @param identityNonce {bigint}
 * @param recipient {OrchardAddressWASM}
 */
module.exports = async function shieldFromIdentity(sdk, amount, identity, signingKey, privateKey, identityNonce, recipient) {
  const stateTransition = await sdk.shielded.createStateTransition('shieldFromIdentity', {
    identity,
    recipient,
    shieldAmount: amount,
    nonce: identityNonce,
    signingKey,
    privateKey,
    userFeeIncrease: 0
  })

  console.log(`Shielding ${amount} credits from identity ${identity.id.base58()} to ${recipient.toBech32m(sdk.getNetwork())}, identityNonce: ${identityNonce}`)

  return stateTransition
}
