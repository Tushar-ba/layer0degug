import { ethers } from "ethers";
import { vars } from "hardhat/config";
import { EndpointId } from '@layerzerolabs/lz-definitions';

async function main() {
    console.log("🌉 Manual bridge test (bypassing quote function)...");
    
    // Get the private key from hardhat vars
    const privateKey = vars.get("ADMIN_PRIVATE_KEY");
    if (!privateKey) {
        throw new Error("ADMIN_PRIVATE_KEY not set in environment");
    }
    
    // Contract addresses
    const arbitrumDepositOApp = "0xa69f7aaA17979dAdDc3b4b7B9009105eE0Dda5b1";
    const avalancheDepositOApp = "0x14b2316249b7092b4C039e0151F55AAFC3f91ea5";
    const arbitrumMyOFT = "0x159437254fbe0Db7fa711895045C37A0FbD3FBae";
    
    // Set up Arbitrum connection
    const arbitrumProvider = new ethers.providers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
    const arbitrumSigner = new ethers.Wallet(privateKey, arbitrumProvider);
    
    // Contract ABIs
    const depositOAppABI = [
        "function bridge(uint32 _dstEid, address _toAddress, uint256 _amount, bytes calldata _options) external payable",
        "function token() external view returns (address)"
    ];
    
    const tokenABI = [
        "function balanceOf(address) external view returns (uint256)",
        "function approve(address spender, uint256 amount) external returns (bool)",
        "function allowance(address owner, address spender) external view returns (uint256)"
    ];
    
    const depositContract = new ethers.Contract(arbitrumDepositOApp, depositOAppABI, arbitrumSigner);
    
    // Get token contract
    const tokenAddress = await depositContract.token();
    const tokenContract = new ethers.Contract(tokenAddress, tokenABI, arbitrumSigner);
    
    console.log("📍 Contract Info:");
    console.log("DepositOApp:", arbitrumDepositOApp);
    console.log("Token:", tokenAddress);
    console.log("Destination:", avalancheDepositOApp);
    
    // Check balances and allowances
    const balance = await tokenContract.balanceOf(arbitrumSigner.address);
    const allowance = await tokenContract.allowance(arbitrumSigner.address, arbitrumDepositOApp);
    
    console.log("\n📊 Current Status:");
    console.log("Token balance:", ethers.utils.formatEther(balance));
    console.log("Current allowance:", ethers.utils.formatEther(allowance));
    
    // Bridge parameters
    const amount = ethers.utils.parseEther("0.1"); // Small test amount
    const destinationAddress = arbitrumSigner.address; // Send to same address on destination
    const destinationEid = EndpointId.AVALANCHE_V2_TESTNET; // 40106
    
    // Create execution options (gas limit for destination)
    const gasLimit = 200000;
    const options = ethers.utils.solidityPack(
        ["uint16", "uint256"],
        [3, gasLimit] // Type 3: LZ_RECEIVE option
    );
    
    console.log("\n🔧 Bridge Parameters:");
    console.log("Amount:", ethers.utils.formatEther(amount));
    console.log("Destination EID:", destinationEid);
    console.log("To address:", destinationAddress);
    console.log("Options:", options);
    
    // Approve tokens if needed
    if (allowance.lt(amount)) {
        console.log("\n📝 Approving tokens...");
        const approveTx = await tokenContract.approve(arbitrumDepositOApp, amount);
        await approveTx.wait();
        console.log("✅ Tokens approved");
    }
    
    // Manual fee estimate (typical LayerZero fees are 0.01-0.1 ETH)
    const manualFee = ethers.utils.parseEther("0.05"); // 0.05 ETH should be enough
    
    console.log("\n🌉 Executing bridge with manual fee...");
    console.log("Manual fee:", ethers.utils.formatEther(manualFee), "ETH");
    
    try {
        const bridgeTx = await depositContract.bridge(
            destinationEid,
            destinationAddress,
            amount,
            options,
            {
                value: manualFee,
                gasLimit: 500000 // High gas limit for safety
            }
        );
        
        console.log("🚀 Bridge transaction sent!");
        console.log("TX Hash:", bridgeTx.hash);
        console.log("Waiting for confirmation...");
        
        const receipt = await bridgeTx.wait();
        console.log("✅ Bridge transaction confirmed!");
        console.log("Block:", receipt.blockNumber);
        console.log("Gas used:", receipt.gasUsed.toString());
        
        // Check for events
        console.log("\n📋 Transaction Events:");
        receipt.logs.forEach((log, index) => {
            try {
                const parsed = depositContract.interface.parseLog(log);
                console.log(`Event ${index}:`, parsed.name, parsed.args);
            } catch (e) {
                console.log(`Event ${index}: Unable to parse`);
            }
        });
        
    } catch (error) {
        console.error("❌ Bridge failed:", error.message);
        if (error.data) {
            console.log("Error data:", error.data);
        }
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});