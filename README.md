# Dash Platform Mass Send Tool

This script allow you to massively send or withdraw credits from your identities

Prepare a list of transfer private keys in a textfile, and the script will process a mass send for you.

## Prerequisites

1) A list of private keys of your identities in a .txt file (each per row, and it must be TRANSFER / CRITICAL, or owner private key) 
2) Node.JS LTS (https://nodejs.org/en/download)

## How to use

### Quick start (no install)

Create a txt file `private_keys.txt` with private keys from your identities, then run
the tool straight from npm with `npx` — paths are resolved relative to your current directory:

```
npx dash-platform-mass-send --private-keys-path private_keys.txt --network testnet --recipient yMVL4WGPLyskTEkhF8BuYHF4R7B8Bxne2N --type withdrawal
```

### From a local clone

1) `git clone https://github.com/pshenmic/dash-platform-mass-send`
2) cd `dash-platform-mass-send`
3) npm install
4) create a txt file `private_keys.txt` with private keys from your identities

Private keys can be written as a WIF or as a hex string, one per line. Append `:proTxHash` when the
credits belong to a masternode identity that has to be looked up by its ProRegTx hash. Any line
starting with `#` is ignored, so a key can be commented out without deleting it:

```
cSwpp87C....
# cSwpp87C....
f1e2d3c4b5a6f7e8d9c0b1a2f3e4d5c6b7a8f9e0d1c2b3a4f5e6d7c8b9a0f1e2:a1b2c3...
```

### Execute script

#### Withdraw all credits to Dash Core (L1) address:

`npx dash-platform-mass-send --private-keys-path private_keys.txt --network testnet --recipient yMVL4WGPLyskTEkhF8BuYHF4R7B8Bxne2N --type withdrawal`

#### Withdraw specific amount of credits to Dash Core (L1) address:

`npx dash-platform-mass-send --private-keys-path private_keys.txt --network testnet --recipient yMVL4WGPLyskTEkhF8BuYHF4R7B8Bxne2N --type withdrawal --amount 10000000000`

#### Transfer all credits to another Platform Identity:
`npx dash-platform-mass-send --private-keys-path private_keys.txt --network testnet --recipient CKKYnVeKoxCbvuEhiT6MDoQaRyXgDECwtxoKL5cqucZE --type transfer`

#### Transfer specific amount of credits to another Platform Identity:
`npx dash-platform-mass-send --private-keys-path private_keys.txt --network testnet --recipient HT3pUBM1Uv2mKgdPEN1gxa7A4PdsvNY89aJbdSKQb5wR --type transfer --amount 10000000`

#### Transfer all credits to a Dash shielded address:
`npx dash-platform-mass-send --private-keys-path private_keys.txt --network testnet --recipient tdash1z... --type transfer`

#### Transfer specific amount of credits to a Dash shielded address:
`npx dash-platform-mass-send --private-keys-path private_keys.txt --network testnet --recipient tdash1z... --type transfer --amount 10000000`

#### Shield all credits with the withdrawal mode:
`npx dash-platform-mass-send --private-keys-path private_keys.txt --network testnet --recipient tdash1z... --type withdrawal`

A shielded address is detected by its prefix (`dash1z` on mainnet, `tdash1z` on testnet), so it works
with both `--type transfer` and `--type withdrawal`: instead of transferring the credits to another
identity or withdrawing them to a Dash Core address, they are shielded into the shielded pool.
Mass shielding works only with the payout address private key, which is the TRANSFER purpose key of the
identity — an OWNER key can not sign it.

Shielding costs more than a plain transfer or withdrawal, because the state transition carries the
Orchard proof (~8 kB), so the default fee is 150000000 credits. Use `--fee` to reserve a different
amount.

The private key of the shielded address itself is never needed by this tool — the credits are
shielded to an address that only its owner (the one holding the seed) can spend.

#### Send through your own DAPI node

By default the SDK bootstraps against the public DAPI seed nodes. Pass `--dapi-url` to pin the tool to
your own endpoint instead — useful for a local node or a private validator:

```
npx dash-platform-mass-send --private-keys-path private_keys.txt --network testnet --recipient yMVL4WGPLyskTEkhF8BuYHF4R7B8Bxne2N --type withdrawal --dapi-url https://1.2.3.4:26658
```

The url must start with `https://`, or `http://` for a local connection. Several urls can be given as a
comma separated list, in which case the SDK rotates between them:

```
--dapi-url https://1.2.3.4:26658,https://5.6.7.8:26658
```

