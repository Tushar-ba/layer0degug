import { HardhatUserConfig } from "hardhat/config";
import "@layerzerolabs/toolbox-hardhat";
import { EndpointId } from '@layerzerolabs/lz-definitions'
import { vars } from "hardhat/config";
import "hardhat-deploy";
import "@nomiclabs/hardhat-ethers";
import "./task/task.ts";

const accounts = vars.get("ADMIN_WALLET_PRIVATE_KEY");

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.28",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  networks: {
    'avalanche-fuji': {
      eid: EndpointId.AVALANCHE_V2_TESTNET,
      url: 'https://avalanche-fuji.drpc.org',
      accounts: [accounts],
      chainId: 43113,
      // Add gas settings for better reliability
      gas: "auto",
      gasPrice: "auto",
      timeout: 60000,
    },
    'arbitrum-sepolia-testnet': {
      eid: EndpointId.ARBSEP_V2_TESTNET,
      url: 'https://sepolia-rollup.arbitrum.io/rpc', // More reliable RPC
      accounts: [accounts],
      chainId: 421614,
      // Add gas settings for better reliability
      gas: "auto",
      gasPrice: "auto", 
      timeout: 120000, // Increased timeout
    }
  },
  // This is essential for hardhat-deploy to work properly
  namedAccounts: {
    deployer: {
      default: 0, // Use the first account (index 0) as the deployer
      // You can specify different deployers per network if needed:
      'avalanche-fuji': 0,
      'arbitrum-sepolia-testnet': 0,
    },
    // You can add more named accounts if needed
    // user: {
    //   default: 1,
    // },
  },
  paths: {
    deploy: 'deploy',
    deployments: 'deployments',
    sources: './contracts',
    tests: './test',
    cache: './cache',
    artifacts: './artifacts',
  },
  // Add timeout settings for better reliability
  mocha: {
    timeout: 60000,
  },
};

export default config;