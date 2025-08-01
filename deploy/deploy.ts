import { HardhatRuntimeEnvironment } from 'hardhat/types';
import { DeployFunction } from 'hardhat-deploy/types';

const LZ_ENDPOINT = '0x6EDCE65403992e310A62460808c4b910D972f10f';

const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  // Destructure the necessary helpers from the Hardhat Runtime Environment
  const { deployments, getNamedAccounts, network } = hre;
  const { deploy } = deployments;

  // getNamedAccounts is the standard way to get the deployer address
  const { deployer } = await getNamedAccounts();

  // Add validation to ensure deployer is defined
  if (!deployer) {
    throw new Error(`Deployer account not found. Please check your hardhat.config.ts namedAccounts configuration.`);
  }

  console.log(`\nDeploying to ${network.name} with account: ${deployer}`);

  try {
    // 1. Deploy MyOFT
    // MUST specify 'from' explicitly to avoid the undefined error
    const myOft = await deploy('MyOFT', {
      from: deployer, // This is crucial - explicitly specify the deployer
      args: [
        'My OFT Token',   // name
        'MyOFT',          // symbol
        LZ_ENDPOINT,
        deployer,         // owner argument
      ],
      log: true,
      waitConfirmations: network.name === 'arbitrum-sepolia-testnet' ? 0 : 1, // Skip confirmation wait for Arbitrum
      // Optional: add gas settings if needed
      // gasLimit: 3000000,
      // gasPrice: ethers.utils.parseUnits('20', 'gwei'),
    });

    console.log(`✅ MyOFT deployed successfully at: ${myOft.address}`);

    // 2. Deploy DepositOApp
    const depositOApp = await deploy('DepositOApp', {
      from: deployer, // This is crucial - explicitly specify the deployer
      args: [
        LZ_ENDPOINT,
        deployer,         // owner argument
        myOft.address,
      ],
      log: true,
      waitConfirmations: network.name === 'arbitrum-sepolia-testnet' ? 0 : 1, // Skip confirmation wait for Arbitrum
      // Optional: add gas settings if needed
      // gasLimit: 3000000,
      // gasPrice: ethers.utils.parseUnits('20', 'gwei'),
    });

    console.log(`✅ DepositOApp deployed successfully at: ${depositOApp.address}`);
    
    console.log('\n🎉 All contracts deployed successfully!');
    console.log(`Network: ${network.name}`);
    console.log(`MyOFT: ${myOft.address}`);
    console.log(`DepositOApp: ${depositOApp.address}`);

  } catch (error) {
    console.error(`❌ Deployment failed on ${network.name}:`, error);
    throw error;
  }
};

export default func;
func.tags = ['MyOFT', 'DepositOApp'];