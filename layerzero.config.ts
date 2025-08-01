import { EndpointId } from '@layerzerolabs/lz-definitions';
import { ExecutorOptionType } from '@layerzerolabs/lz-v2-utilities';
import { TwoWayConfig, generateConnectionsConfig } from '@layerzerolabs/metadata-tools';
import { OAppEnforcedOption, OmniPointHardhat } from '@layerzerolabs/toolbox-hardhat';

// ===================== Contracts for MyOFT =======================
const arbitrumMyOFT: OmniPointHardhat = {
  eid: EndpointId.ARBSEP_V2_TESTNET, // FIXED: Using ARBSEP instead of ARBITRUM
  contractName: 'MyOFT',
  address: '0x159437254fbe0Db7fa711895045C37A0FbD3FBae', // From your deployment
};

const avalancheMyOFT: OmniPointHardhat = {
  eid: EndpointId.AVALANCHE_V2_TESTNET,
  contractName: 'MyOFT',
  address: '0xe1b2a4A5ABdEF6B022719Dd9EA39a3c53f704F7c', // From your deployment
};

// =================== Contracts for DepositOApp ===================
const arbitrumDepositOApp: OmniPointHardhat = {
  eid: EndpointId.ARBSEP_V2_TESTNET, // FIXED: Using ARBSEP instead of ARBITRUM
  contractName: 'DepositOApp',
  address: '0xa69f7aaA17979dAdDc3b4b7B9009105eE0Dda5b1', // From your deployment
};

const avalancheDepositOApp: OmniPointHardhat = {
  eid: EndpointId.AVALANCHE_V2_TESTNET,
  contractName: 'DepositOApp',
  address: '0x14b2316249b7092b4C039e0151F55AAFC3f91ea5', // From your deployment
};

// Configure enforced options for MyOFT transfers (msg type 1)
const OFT_ENFORCED_OPTIONS: OAppEnforcedOption[] = [
  {
    msgType: 1, // Standard OFT transfer
    optionType: ExecutorOptionType.LZ_RECEIVE,
    gas: 200000, // Gas for MyOFT _lzReceive
    value: 0,
  },
];

// Configure enforced options for DepositOApp messages (msg type 1)
const DEPOSIT_ENFORCED_OPTIONS: OAppEnforcedOption[] = [
  {
    msgType: 1, // DepositOApp message
    optionType: ExecutorOptionType.LZ_RECEIVE,
    gas: 300000, // Gas for DepositOApp _lzReceive
    value: 0,
  },
];

// Define the pathways for MyOFT transfers (only between deployed networks)
const oftPathways: TwoWayConfig[] = [
  [
    arbitrumMyOFT,
    avalancheMyOFT,
    [['LayerZero Labs'], []], // [requiredDVNs, [optionalDVNs, threshold]]
    [1, 1], // [source to dest confirmations, dest to source confirmations]
    [OFT_ENFORCED_OPTIONS, OFT_ENFORCED_OPTIONS],
  ],
];

// Define pathways for DepositOApp (only between deployed networks)
const depositPathways: TwoWayConfig[] = [
  [
    arbitrumDepositOApp,
    avalancheDepositOApp,
    [['LayerZero Labs'], []],
    [1, 1],
    [DEPOSIT_ENFORCED_OPTIONS, DEPOSIT_ENFORCED_OPTIONS],
  ],
];

export default async function () {
  // Combine all pathways into a single array
  const allPathways = [...oftPathways, ...depositPathways];
  
  // Generate connections config from all pathways
  const connections = await generateConnectionsConfig(allPathways);
  
  return {
    contracts: [
      // MyOFT contracts (both deployed networks)
      { contract: arbitrumMyOFT },
      { contract: avalancheMyOFT },
      
      // DepositOApp contracts (both deployed networks)
      { contract: arbitrumDepositOApp },
      { contract: avalancheDepositOApp },
    ],
    connections,
  };
}