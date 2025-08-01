import { task } from "hardhat/config";
import { HardhatRuntimeEnvironment } from "hardhat/types";
import { ethers } from "ethers";
import { vars } from "hardhat/config";
import { EndpointId } from "@layerzerolabs/lz-definitions";

// Helper function to get endpoint ID from network name
function getEndpointId(networkName: string): number {
  const endpointMap: { [key: string]: number } = {
    "avalanche-fuji": EndpointId.AVALANCHE_V2_TESTNET,
    "arbitrum-sepolia-testnet": EndpointId.ARBSEP_V2_TESTNET,
    "ethereum-sepolia": EndpointId.SEPOLIA_V2_TESTNET,
    "base-sepolia": EndpointId.BASESEP_V2_TESTNET,
    "optimism-sepolia": EndpointId.OPTSEP_V2_TESTNET,
    "polygon-amoy": EndpointId.AMOY_V2_TESTNET,
  };
  
  const eid = endpointMap[networkName];
  if (!eid) {
    throw new Error(`Unsupported network: ${networkName}`);
  }
  return eid;
}

// Helper function to parse amount with decimals
function parseTokenAmount(amount: string, decimals: number = 18): bigint {
  if (amount.includes('.')) {
    const [whole, fraction] = amount.split('.');
    const paddedFraction = fraction.padEnd(decimals, '0').slice(0, decimals);
    return BigInt(whole + paddedFraction);
  }
  return BigInt(amount) * (10n ** BigInt(decimals));
}

// Helper function to get provider based on network
function getProvider(networkName: string): ethers.providers.JsonRpcProvider {
  const rpcUrls: { [key: string]: string } = {
    "avalanche-fuji": "https://avalanche-fuji.drpc.org",
    "arbitrum-sepolia-testnet": "https://sepolia-rollup.arbitrum.io/rpc",
    "ethereum-sepolia": "https://rpc.sepolia.org",
    "base-sepolia": "https://sepolia.base.org",
    "optimism-sepolia": "https://sepolia.optimism.io",
    "polygon-amoy": "https://rpc-amoy.polygon.technology",
  };
  
  const rpcUrl = rpcUrls[networkName];
  if (!rpcUrl) {
    throw new Error(`Unsupported network: ${networkName}`);
  }
  
  return new ethers.providers.JsonRpcProvider(rpcUrl);
}

// Task to quote bridge fee
task("deposit:quote", "Quote the fee for bridging tokens via DepositOApp")
  .addParam("contract", "DepositOApp contract address")
  .addParam("to", "Recipient address on destination chain")
  .addParam("amount", "Amount of tokens to bridge (e.g., '100' or '100.5')")
  .addParam("dstNetwork", "Destination network name (e.g., 'avalanche-fuji')")
  .addOptionalParam("decimals", "Token decimals (default: 18)", "18")
  .addOptionalParam("gasLimit", "Gas limit for destination execution (default: 200000)", "200000")
  .setAction(async (taskArgs, hre: HardhatRuntimeEnvironment) => {
    try {
      console.log("🔍 Quoting bridge fee...");
      console.log("Contract:", taskArgs.contract);
      console.log("To:", taskArgs.to);
      console.log("Amount:", taskArgs.amount);
      console.log("Destination Network:", taskArgs.dstNetwork);

      // Get provider for the current network
      const provider = getProvider(hre.network.name);
      
      // Get contract instance using ethers directly
      const depositOApp = new ethers.Contract(taskArgs.contract, [
        "function quoteBridge(uint32 dstEid, address to, uint256 amount, bytes calldata options, bool payInLzToken) external view returns (uint256 nativeFee, uint256 lzTokenFee)",
        "function token() external view returns (address)"
      ], provider);
      
      // Get destination endpoint ID
      const dstEid = getEndpointId(taskArgs.dstNetwork);
      console.log("Destination EID:", dstEid);

      // Parse amount
      const decimals = parseInt(taskArgs.decimals);
      const amount = parseTokenAmount(taskArgs.amount, decimals);
      console.log("Parsed Amount:", amount.toString());

      // Create execution options (gas limit for destination)
      const gasLimit = parseInt(taskArgs.gasLimit);
      const options = ethers.utils.solidityPack(
        ["uint16", "uint256"],
        [3, gasLimit] // Type 3: LZ_RECEIVE option
      );

      // Quote the fee
      const fee = await depositOApp.quoteBridge(
        dstEid,
        taskArgs.to,
        amount,
        options,
        false // Pay in native token, not ZRO
      );

      console.log("\n✅ Quote Result:");
      console.log("Native Fee:", ethers.utils.formatEther(fee.nativeFee), "ETH");
      console.log("LZ Token Fee:", ethers.utils.formatEther(fee.lzTokenFee), "ZRO");
      console.log("Total Native Fee (Wei):", fee.nativeFee.toString());

      return {
        nativeFee: fee.nativeFee,
        lzTokenFee: fee.lzTokenFee,
        dstEid: dstEid,
        amount: amount,
        options: options
      };

    } catch (error) {
      console.error("❌ Error quoting bridge fee:", error);
      throw error;
    }
  });

// Task to execute bridge with automatic fee calculation
task("deposit:bridge", "Bridge tokens via DepositOApp with automatic fee calculation")
  .addParam("contract", "DepositOApp contract address")
  .addParam("to", "Recipient address on destination chain")
  .addParam("amount", "Amount of tokens to bridge (e.g., '100' or '100.5')")
  .addParam("dstNetwork", "Destination network name (e.g., 'avalanche-fuji')")
  .addOptionalParam("decimals", "Token decimals (default: 18)", "18")
  .addOptionalParam("gasLimit", "Gas limit for destination execution (default: 200000)", "200000")
  .addOptionalParam("feeMultiplier", "Fee multiplier for safety margin (default: 1.1)", "1.1")
  .setAction(async (taskArgs, hre: HardhatRuntimeEnvironment) => {
    try {
      console.log("🌉 Starting bridge process...");
      
      // Get the private key from hardhat vars
      const privateKey = vars.get("ADMIN_PRIVATE_KEY");
      if (!privateKey) {
        throw new Error("ADMIN_PRIVATE_KEY not set in environment");
      }
      
      // Set up provider and signer
      const provider = getProvider(hre.network.name);
      const signer = new ethers.Wallet(privateKey, provider);
      console.log("Signer:", signer.address);

      // Get contract instance
      const depositOApp = new ethers.Contract(taskArgs.contract, [
        "function quoteBridge(uint32 dstEid, address to, uint256 amount, bytes calldata options, bool payInLzToken) external view returns (uint256 nativeFee, uint256 lzTokenFee)",
        "function bridge(uint32 dstEid, address to, uint256 amount, bytes calldata options) external payable",
        "function token() external view returns (address)"
      ], signer);
      
      // Get destination endpoint ID
      const dstEid = getEndpointId(taskArgs.dstNetwork);
      
      // Parse amount
      const decimals = parseInt(taskArgs.decimals);
      const amount = parseTokenAmount(taskArgs.amount, decimals);

      // Create execution options
      const gasLimit = parseInt(taskArgs.gasLimit);
      const options = ethers.utils.solidityPack(
        ["uint16", "uint256"],
        [3, gasLimit]
      );

      console.log("\n1️⃣ Quoting bridge fee...");
      // Quote the fee first
      const fee = await depositOApp.quoteBridge(
        dstEid,
        taskArgs.to,
        amount,
        options,
        false
      );

      // Apply safety multiplier to native fee
      const feeMultiplier = parseFloat(taskArgs.feeMultiplier);
      const safeFee = (fee.nativeFee * BigInt(Math.floor(feeMultiplier * 100))) / 100n;
      
      console.log("Quoted Native Fee:", ethers.utils.formatEther(fee.nativeFee), "ETH");
      console.log("Safe Fee (with multiplier):", ethers.utils.formatEther(safeFee), "ETH");

      console.log("\n2️⃣ Checking token approval...");
      // Get token contract and check allowance
      const tokenAddress = await depositOApp.token();
      const token = new ethers.Contract(tokenAddress, [
        "function allowance(address owner, address spender) external view returns (uint256)",
        "function approve(address spender, uint256 amount) external returns (bool)",
        "function balanceOf(address account) external view returns (uint256)"
      ], signer);
      
      const allowance = await token.allowance(signer.address, taskArgs.contract);
      console.log("Current Allowance:", ethers.utils.formatUnits(allowance, decimals));
      console.log("Required Amount:", ethers.utils.formatUnits(amount, decimals));

      if (allowance < amount) {
        console.log("\n📝 Approving tokens...");
        const approveTx = await token.approve(taskArgs.contract, amount);
        console.log("Approve TX:", approveTx.hash);
        await approveTx.wait();
        console.log("✅ Tokens approved");
      }

      console.log("\n3️⃣ Executing bridge...");
      // Execute the bridge
      const bridgeTx = await depositOApp.bridge(
        dstEid,
        taskArgs.to,
        amount,
        options,
        {
          value: safeFee // Use the calculated safe fee
        }
      );

      console.log("Bridge TX:", bridgeTx.hash);
      console.log("Waiting for confirmation...");
      
      const receipt = await bridgeTx.wait();
      console.log("✅ Bridge completed!");
      console.log("Gas Used:", receipt.gasUsed.toString());
      console.log("Block Number:", receipt.blockNumber);

      // Parse events
      const depositEvent = receipt.logs.find((log: any) => {
        try {
          const parsed = depositOApp.interface.parseLog(log);
          return parsed?.name === "TokensDeposited";
        } catch {
          return false;
        }
      });

      if (depositEvent) {
        const parsed = depositOApp.interface.parseLog(depositEvent);
        console.log("\n📦 Deposit Event:");
        console.log("From:", parsed?.args[0]);
        console.log("Amount:", ethers.utils.formatUnits(parsed?.args[1], decimals));
      }

      return {
        txHash: bridgeTx.hash,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed,
        feeUsed: safeFee
      };

    } catch (error) {
      console.error("❌ Error bridging tokens:", error);
      throw error;
    }
  });

// Task to check contract status
task("deposit:status", "Check DepositOApp contract status and balances")
  .addParam("contract", "DepositOApp contract address")
  .addOptionalParam("decimals", "Token decimals (default: 18)", "18")
  .setAction(async (taskArgs, hre: HardhatRuntimeEnvironment) => {
    try {
      console.log("📊 Checking contract status...");
      
      // Get provider for the current network
      const provider = getProvider(hre.network.name);
      
      const depositOApp = new ethers.Contract(taskArgs.contract, [
        "function token() external view returns (address)",
        "function owner() external view returns (address)",
        "function endpoint() external view returns (address)"
      ], provider);
      const decimals = parseInt(taskArgs.decimals);

      // Get basic info
      const tokenAddress = await depositOApp.token();
      const owner = await depositOApp.owner();
      const endpoint = await depositOApp.endpoint();

      console.log("\n📋 Contract Info:");
      console.log("Contract:", taskArgs.contract);
      console.log("Token:", tokenAddress);
      console.log("Owner:", owner);
      console.log("Endpoint:", endpoint);

      // Get token balance
      const token = new ethers.Contract(tokenAddress, [
        "function balanceOf(address account) external view returns (uint256)",
        "function symbol() external view returns (string)",
        "function name() external view returns (string)"
      ], provider);
      const balance = await token.balanceOf(taskArgs.contract);
      const symbol = await token.symbol();
      const name = await token.name();

      console.log("\n💰 Token Info:");
      console.log("Name:", name);
      console.log("Symbol:", symbol);
      console.log("Contract Balance:", ethers.utils.formatUnits(balance, decimals), symbol);

      return {
        contract: taskArgs.contract,
        token: tokenAddress,
        owner,
        endpoint,
        balance: balance,
        symbol,
        name
      };

    } catch (error) {
      console.error("❌ Error checking status:", error);
      throw error;
    }
  });

export {};