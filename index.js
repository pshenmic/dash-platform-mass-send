#!/usr/bin/env node
const fs = require('fs')
const readline = require('readline')
const arg = require('arg')
const { DashPlatformSDK } = require('dash-platform-sdk')
const { DashPlatformShielded } = require('dash-platform-shielded')
const { PrivateKeyWASM } = require('dash-platform-sdk/types')

const parseArguments = require('./src/parseArguments')
const fetchIdentity = require('./src/fetchIdentity')
const transfer = require('./src/transfer')
const shieldFromIdentity = require('./src/shieldFromIdentity')
const withdrawal = require('./src/withdrawal')

const args = arg({
  '--amount': String,
  '--type': String,
  '--recipient': String,
  '--private-keys-path': String,
  '--network': String,
  '--dapi-url': String,
  '--fee': Number,

  '-a': '--amount',
  '-f': '--fee',
  '-r': '--recipient',
  '-p': '--private-keys-path',
  '-n': '--network',
  '-d': '--dapi-url',
})

const { fee, network, type, amount, privateKeysFullPath, recipient, shieldedAddress, dapiUrls } = parseArguments(args)

const sdk = new DashPlatformSDK({ network, shielded: new DashPlatformShielded(), ...(dapiUrls != null ? { dapiUrl: dapiUrls } : {}) })

// ShieldedController caches the builder instance before its native init() — the Halo 2
// setup key build, several seconds — resolves, and every line below kicks off processSend
// concurrently, so keys racing the first shielded call would get a builder whose native
// bindings are not set yet and fail on "Cannot read properties of undefined (reading
// 'shieldFromIdentity')". Warm the builder once, up front, and gate every send on it.
const shieldedReady = shieldedAddress != null ? sdk.shielded.init() : Promise.resolve()

var rd = readline.createInterface({
  input: fs.createReadStream(privateKeysFullPath),
  console: false
})

rd.on('line', function(line) {
  const trimmedLine = line.trim()

  if (trimmedLine.startsWith('#')) {
    return
  }

  const [wifOrHex,proTxHash] = trimmedLine.split(':')

  let privateKey

  try {
    if (/^[0-9a-fA-F]{64}$/.test(wifOrHex)) {
      privateKey = PrivateKeyWASM.fromHex(wifOrHex, network)
    } else {
      privateKey = PrivateKeyWASM.fromWIF(wifOrHex)
    }
  } catch (e) {
    console.error(e)
    console.error('Error during importing private key, skipping')

    return
  }

  // todo check network of private key
  shieldedReady
    .then(() => processSend(privateKey, proTxHash))
    .catch((err) => console.error(`Error during processing private key (${wifOrHex.substring(0,8)}....): ${err?.message ?? (typeof err?.toString === 'function' && err.toString()) ?? err }`))
    .finally(() => console.log())
});

/**
 *
 * @param privateKey {PrivateKeyWASM}
 * @param proTxHash {string}
 * @return {Promise<void>}
 */
const processSend = async (privateKey, proTxHash) => {
  const identity = await fetchIdentity(sdk, privateKey.getPublicKeyHash(), proTxHash)

  if (identity == null) {
    throw new Error(`Could not find identity in the network. If you do mass withdrawal try supplying proTxHash after your private key in format privateKey:proTxHash per each line`)
  }

  const [identityPublicKey] = identity.getPublicKeys()
    .filter(identityPublicKey => identityPublicKey.getPublicKeyHash() === privateKey.getPublicKeyHash())

  if (identityPublicKey == null) {
    throw new Error(`Could not find matching public key for your private key in Identity ${identity.id.base58()}`)
  }

  if (identityPublicKey.purpose !== 'TRANSFER' &&
    identityPublicKey.purpose !== 'OWNER' &&
    identityPublicKey.securityLevel !== 'CRITICAL') {
    throw new Error('Wrong private key supplied, should be purpose TRANSFER or OWNER and security level CRITICAL')
  }

  if (shieldedAddress != null && identityPublicKey.purpose !== 'TRANSFER') {
    throw new Error(`Shielding credits works only with the payout address private key, which is the TRANSFER purpose key (the supplied key #${identityPublicKey.keyId} is ${identityPublicKey.purpose} purpose)`)
  }

  if (identityPublicKey.keyId === 1 && identityPublicKey.purpose === 'OWNER' && recipient != null) {
    throw new Error('Recipient can not be set if withdrawal happens with OWNER key')
  }

  const balance = await sdk.identities.getIdentityBalance(identity.id)
  const identityNonce = (await sdk.identities.getIdentityNonce(identity.id)) + BigInt(1)

  console.log(`Identity ${identity.id.base58()}, balance: ${balance} credits.`)

  const amountToSend = (amount ? BigInt(amount) : balance) - fee

  if (amountToSend + fee > balance) {
    throw new Error(`Not enough balance, balance: ${balance} amount to send: ${amountToSend}, fee: ${fee} amount with fees: ${amountToSend + fee}`)
  }

  if (amountToSend < 0n) {
    throw new Error(`Amount + fee must be above zero (current ${amountToSend})`)
  }

  const isShieldedSend = shieldedAddress != null

  let stateTransition

  if (isShieldedSend) {
    stateTransition = await shieldFromIdentity(sdk, amountToSend, identity, identityPublicKey, privateKey, identityNonce, shieldedAddress)

    const minRequiredFee = stateTransition.calculateMinRequiredFee()

    if (fee < minRequiredFee) {
      throw new Error(`Fee is too low for a shielded send, minimum is ${minRequiredFee} credits but ${fee} was reserved (set it via --fee flag)`)
    }
  } else if (type === 'transfer') {
    stateTransition = await transfer(sdk, amountToSend, identity.id, recipient, identityNonce)
  } else if (type === 'withdrawal') {
    stateTransition = await withdrawal(sdk, amountToSend, identity.id, identityNonce, recipient)
  } else {
    throw new Error('Unknown send type')
  }

  console.log(`Transaction hex: ${stateTransition.hex()}`)

  // shieldFromIdentity is signed by the SDK with the supplied key
  if (!isShieldedSend) {
    await stateTransition.sign(privateKey, identityPublicKey)
  }

 // await sdk.stateTransitions.broadcast(stateTransition)

  console.log(`Transaction successfully broadcasted ${stateTransition.hash(true)}`)
}
