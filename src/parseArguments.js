const fs = require('fs')
const path = require('path')
const { OrchardAddressWASM } = require('dash-platform-shielded')
const { DEFAULT_WITHDRAWAL_FEE, DEFAULT_TRANSFER_FEE, DEFAULT_SHIELDED_FEE } = require('./constants')

const DEFAULT_FEES = {
  withdrawal: DEFAULT_WITHDRAWAL_FEE,
  transfer: DEFAULT_TRANSFER_FEE,
  shielded: DEFAULT_SHIELDED_FEE
}

// Shielded (Orchard) addresses are bech32m encoded with a network specific prefix
const SHIELDED_ADDRESS_PREFIXES = {
  mainnet: 'dash1z',
  testnet: 'tdash1z'
}

const getShieldedAddressNetwork = (address) =>
  Object.keys(SHIELDED_ADDRESS_PREFIXES).find((network) => address.startsWith(SHIELDED_ADDRESS_PREFIXES[network]))

module.exports = function (args) {
  const amount = args['--amount']
  const type = args['--type']
  const recipient = args['--recipient']
  const privateKeysPath = args['--private-keys-path']
  const network = args['--network']

  if (!type) {
    throw new Error('Type of mass send must be specified via --type flag')
  }

  if (type !== 'transfer' && type !== 'withdrawal') {
    throw new Error(`Mass send type must be either 'transfer' or 'withdrawal'`)
  }

  if (network !== 'testnet' && network !== 'mainnet') {
    throw new Error('Network could only testnet or mainnet')
  }

  if (!network) {
    throw new Error('Network must be specified via --network flag')
  }

  if (network !== 'testnet' && network !== 'mainnet') {
    throw new Error('Network could only testnet or mainnet')
  }

  if (type === 'transfer' && !recipient) {
    throw new Error('Specify the recipient of the funds via --recipient flag')
  }

  let shieldedAddress

  if (recipient != null) {
    const shieldedAddressNetwork = getShieldedAddressNetwork(recipient)

    if (shieldedAddressNetwork != null) {
      if (shieldedAddressNetwork !== network) {
        throw new Error(`Shielded address was created for ${shieldedAddressNetwork}, but the network is set to ${network}. Pass the --network ${shieldedAddressNetwork} flag to shield to this address`)
      }

      try {
        shieldedAddress = OrchardAddressWASM.fromBech32m(recipient)
      } catch (e) {
        throw new Error(`Invalid shielded address supplied via --recipient flag: ${e.message ?? e}`)
      }
    }
  }

  if (!privateKeysPath) {
    throw new Error('Please provide path to file with private keys via --private-keys-path flag')
  }

  const fee = args['--fee'] != null ? BigInt(args['--fee']) : BigInt(DEFAULT_FEES[shieldedAddress != null ? 'shielded' : type])

  const privateKeysFullPath = path.join(privateKeysPath.startsWith('/')  ? privateKeysPath : path.join(process.cwd(), privateKeysPath))

  if (!fs.existsSync(privateKeysFullPath)) {
    throw new Error(`Could not find private keys file at path ${privateKeysFullPath}`)
  }

  return {amount, type, privateKeysPath, recipient, network, privateKeysFullPath, fee, shieldedAddress}
}
