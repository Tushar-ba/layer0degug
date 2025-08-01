import { ethers } from "ethers";
import { vars } from "hardhat/config";
import { EndpointId } from '@layerzerolabs/lz-definitions';

async function main() {
    console.log("🔗 Setting DepositOApp peers manually...");
    
    // Get the private key from hardhat vars
    const privateKey = vars.get("ADMIN_PRIVATE_KEY");
    if (!privateKey) {
        throw new Error("ADMIN_PRIVATE_KEY not set in environment");
    }
    
    // Contract addresses from layerzero.config.ts
    const arbitrumDepositOApp = "0xa69f7aaA17979dAdDc3b4b7B9009105eE0Dda5b1";
    const avalancheDepositOApp = "0x14b2316249b7092b4C039e0151F55AAFC3f91ea5";
    
    // Endpoint IDs
    const ARBITRUM_EID = EndpointId.ARBSEP_V2_TESTNET; // 40231
    const AVALANCHE_EID = EndpointId.AVALANCHE_V2_TESTNET; // 40106
    
    // Contract ABI for setPeer function
    const oappABI = [
        "function setPeer(uint32 _eid, bytes32 _peer) external",
        "function peers(uint32 _eid) external view returns (bytes32)",
        "function owner() external view returns (address)"
    ];
    
    console.log("📍 Contract Addresses:");
    console.log("Arbitrum DepositOApp:", arbitrumDepositOApp);
    console.log("Avalanche DepositOApp:", avalancheDepositOApp);
    console.log("Arbitrum EID:", ARBITRUM_EID);
    console.log("Avalanche EID:", AVALANCHE_EID);
    
    // Helper function to convert address to bytes32
    function addressToBytes32(address: string): string {
        return ethers.utils.hexZeroPad(address, 32);
    }
    
    // 1. Set peer on Arbitrum (source) -> Avalanche (destination)
    console.log("\n1️⃣ Setting peer on Arbitrum DepositOApp...");
    const arbitrumProvider = new ethers.providers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
    const arbitrumSigner = new ethers.Wallet(privateKey, arbitrumProvider);
    const arbitrumContract = new ethers.Contract(arbitrumDepositOApp, oappABI, arbitrumSigner);
    
    // Check current peer
    console.log("Checking current peer on Arbitrum for Avalanche EID...");
    const currentArbitrumPeer = await arbitrumContract.peers(AVALANCHE_EID);
    console.log("Current peer:", currentArbitrumPeer);
    
    if (currentArbitrumPeer === "0x0000000000000000000000000000000000000000000000000000000000000000") {
        console.log("Setting peer on Arbitrum...");
        const avalanchePeerBytes32 = addressToBytes32(avalancheDepositOApp);
        console.log("Avalanche peer as bytes32:", avalanchePeerBytes32);
        
        const tx1 = await arbitrumContract.setPeer(AVALANCHE_EID, avalanchePeerBytes32);
        console.log("Transaction hash:", tx1.hash);
        await tx1.wait();
        console.log("✅ Peer set on Arbitrum successfully!");
    } else {
        console.log("✅ Peer already set on Arbitrum");
    }
    
    // 2. Set peer on Avalanche (source) -> Arbitrum (destination)
    console.log("\n2️⃣ Setting peer on Avalanche DepositOApp...");
    const avalancheProvider = new ethers.providers.JsonRpcProvider("https://avalanche-fuji.drpc.org");
    const avalancheSigner = new ethers.Wallet(privateKey, avalancheProvider);
    const avalancheContract = new ethers.Contract(avalancheDepositOApp, oappABI, avalancheSigner);
    
    // Check current peer
    console.log("Checking current peer on Avalanche for Arbitrum EID...");
    const currentAvalanchePeer = await avalancheContract.peers(ARBITRUM_EID);
    console.log("Current peer:", currentAvalanchePeer);
    
    if (currentAvalanchePeer === "0x0000000000000000000000000000000000000000000000000000000000000000") {
        console.log("Setting peer on Avalanche...");
        const arbitrumPeerBytes32 = addressToBytes32(arbitrumDepositOApp);
        console.log("Arbitrum peer as bytes32:", arbitrumPeerBytes32);
        
        const tx2 = await avalancheContract.setPeer(ARBITRUM_EID, arbitrumPeerBytes32);
        console.log("Transaction hash:", tx2.hash);
        await tx2.wait();
        console.log("✅ Peer set on Avalanche successfully!");
    } else {
        console.log("✅ Peer already set on Avalanche");
    }
    
    // 3. Verify peers are set correctly
    console.log("\n3️⃣ Verifying peer connections...");
    const finalArbitrumPeer = await arbitrumContract.peers(AVALANCHE_EID);
    const finalAvalanchePeer = await avalancheContract.peers(ARBITRUM_EID);
    
    console.log("Final Arbitrum -> Avalanche peer:", finalArbitrumPeer);
    console.log("Final Avalanche -> Arbitrum peer:", finalAvalanchePeer);
    
    const expectedAvalanchePeer = addressToBytes32(avalancheDepositOApp);
    const expectedArbitrumPeer = addressToBytes32(arbitrumDepositOApp);
    
    if (finalArbitrumPeer.toLowerCase() === expectedAvalanchePeer.toLowerCase() &&
        finalAvalanchePeer.toLowerCase() === expectedArbitrumPeer.toLowerCase()) {
        console.log("\n🎉 All peers set correctly!");
        console.log("✅ Arbitrum DepositOApp knows about Avalanche DepositOApp");
        console.log("✅ Avalanche DepositOApp knows about Arbitrum DepositOApp");
    } else {
        console.log("\n❌ Peer verification failed!");
        console.log("Expected Arbitrum -> Avalanche:", expectedAvalanchePeer);
        console.log("Expected Avalanche -> Arbitrum:", expectedArbitrumPeer);
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});