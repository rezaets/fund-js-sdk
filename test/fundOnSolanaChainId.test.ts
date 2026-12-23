// Regression tests for Solana chain-id validation in
// FundOnSolanaForRedPacket.init().
//
// The heavy Anchor/Solana dependencies are mocked: init() only needs
// getProgram() from ./solana/program, and the provider under test is a
// fake whose connection.getGenesisHash() returns a fixed genesis hash.
// SUPPORTEDSOLANACHAINIDS (src/config/constants.ts) holds exactly these
// genesis hashes: devnet first, mainnet-beta second.

jest.mock("@coral-xyz/anchor", () => ({
  web3: { PublicKey: { default: {} } },
}));
jest.mock("@solana/web3.js", () => ({
  PublicKey: class PublicKey {},
}));
jest.mock("../src/classes/solana/program", () => ({
  getProgram: jest.fn(() => ({})),
  toTokenAmount: jest.fn(),
  getTokenDecimals: jest.fn(),
  formatAttestation: jest.fn(),
  hexToUint8Array: jest.fn(),
  decodeReSendEvent: jest.fn(),
  decodeClaimEvent: jest.fn(),
}));
jest.mock("../src/classes/solana/sdk", () => ({
  reSend: jest.fn(),
  getREInfo: jest.fn(),
  reClaim: jest.fn(),
  reSenderWithdraw: jest.fn(),
}));

import { FundOnSolanaForRedPacket } from "../src/classes/FundOnSolanaForRedPacket";

const DEVNET_GENESIS_HASH = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1";
const MAINNET_GENESIS_HASH = "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp";

const providerWithGenesisHash = (genesisHash: string) => ({
  connection: {
    getGenesisHash: jest.fn().mockResolvedValue(genesisHash),
  },
  publicKey: {},
});

describe("FundOnSolanaForRedPacket.init chain-id validation", () => {
  it("rejects when the provider is on devnet but chainId is mainnet", async () => {
    const fund = new FundOnSolanaForRedPacket();
    await expect(
      fund.init(providerWithGenesisHash(DEVNET_GENESIS_HASH), MAINNET_GENESIS_HASH)
    ).rejects.toBe(
      `Please connect to the chain with ID ${MAINNET_GENESIS_HASH} first.`
    );
  });

  it("rejects when the provider is on mainnet but chainId is devnet", async () => {
    // The dangerous direction: the app believes it is on devnet while
    // fund/claim/withdraw would spend real mainnet funds.
    const fund = new FundOnSolanaForRedPacket();
    await expect(
      fund.init(providerWithGenesisHash(MAINNET_GENESIS_HASH), DEVNET_GENESIS_HASH)
    ).rejects.toBe(
      `Please connect to the chain with ID ${DEVNET_GENESIS_HASH} first.`
    );
  });

  it("resolves 'success' when the provider genesis hash matches chainId", async () => {
    const fund = new FundOnSolanaForRedPacket();
    await expect(
      fund.init(providerWithGenesisHash(MAINNET_GENESIS_HASH), MAINNET_GENESIS_HASH)
    ).resolves.toBe("success");
  });

  it("rejects instead of silently succeeding when getGenesisHash fails", async () => {
    const fund = new FundOnSolanaForRedPacket();
    const provider = {
      connection: {
        getGenesisHash: jest.fn().mockRejectedValue(new Error("RPC unavailable")),
      },
      publicKey: {},
    };
    await expect(fund.init(provider, MAINNET_GENESIS_HASH)).rejects.toThrow(
      "RPC unavailable"
    );
  });
});
