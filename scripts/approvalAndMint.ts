import { ethers } from "ethers";
import { vars } from "hardhat/config";

async function main() {
    // Get the private key from hardhat vars
    const privateKey = vars.get("ADMIN_PRIVATE_KEY");
    if (!privateKey) {
        throw new Error("ADMIN_PRIVATE_KEY not set in environment");
    }
    
    // Set up provider and signer for Avalanche Fuji
    const provider = new ethers.providers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
    const signer = new ethers.Wallet(privateKey, provider);
    
    // Get the contract ABI and create contract instance
    const MyOFT = new ethers.Contract("0x159437254fbe0Db7fa711895045C37A0FbD3FBae", [
        "function mint(address to, uint256 amount) external",
        "function approve(address spender, uint256 amount) external returns (bool)",
        "function balanceOf(address account) external view returns (uint256)"
    ], signer);
    
    const amount = ethers.utils.parseUnits("10000000", 18);
    const depositAddress = "0xa69f7aaA17979dAdDc3b4b7B9009105eE0Dda5b1"; // DepositOApp address
    
    console.log("Deployer address:", signer.address);
    console.log("DepositOApp address:", depositAddress);
    console.log("Amount to mint/approve:", ethers.utils.formatUnits(amount, 18));
    
    // Mint tokens for deployer
    const mintDeployer = await MyOFT.mint(signer.address, amount);
    await mintDeployer.wait();
    console.log("✅ Minted tokens for deployer");
    
    // Mint tokens for DepositOApp
    const mintDeposit = await MyOFT.mint(depositAddress, amount);
    await mintDeposit.wait();
    console.log("✅ Minted tokens for DepositOApp");
    
    // Approve DepositOApp to spend tokens
    const approveTx = await MyOFT.approve(depositAddress, amount);
    await approveTx.wait();
    console.log("✅ Approved DepositOApp to spend tokens");
    
    // Check balances
    const deployerBalance = await MyOFT.balanceOf(signer.address);
    const depositBalance = await MyOFT.balanceOf(depositAddress);
    
    console.log("\n📊 Final Balances:");
    console.log("Deployer balance:", ethers.utils.formatUnits(deployerBalance, 18));
    console.log("DepositOApp balance:", ethers.utils.formatUnits(depositBalance, 18));
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});