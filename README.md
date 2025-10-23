# 🎉 Transparent Sponsorship Tracking for Festivals

Welcome to a revolutionary way to bring transparency and accountability to festival sponsorships using the Stacks blockchain! This Web3 project addresses the real-world problem of opaque funding in cultural, music, and community festivals, where sponsors often lack visibility into how their contributions are used, leading to mistrust, inefficiencies, and potential mismanagement. By leveraging blockchain, sponsors can track funds in real-time, verify allocations, and even participate in governance, ensuring every dollar supports the event transparently and fairly.

## ✨ Features

🔍 Real-time tracking of sponsorship funds and expenditures  
💰 Secure, multi-signature wallet for fund management  
🗳️ Sponsor voting on budget allocations  
📊 Immutable audit trails for all transactions  
🤝 Tiered sponsorship levels with NFT perks (e.g., badges, access passes)  
🚨 Automated alerts for fund milestones or discrepancies  
✅ Public verification of sponsorship impacts (e.g., reports on event outcomes)  
🔒 Anti-fraud mechanisms to prevent unauthorized withdrawals  

## 🛠 How It Works

This project is built with Clarity smart contracts on the Stacks blockchain, ensuring security and decentralization. It involves 8 interconnected smart contracts for modularity and scalability:

1. **FestivalRegistry.clar**: Registers new festivals with details like name, date, organizer, and expected budget. Ensures unique festival IDs and prevents duplicates.
2. **SponsorshipTier.clar**: Defines sponsorship tiers (e.g., Bronze, Silver, Gold) with associated perks, minimum contributions, and NFT minting logic.
3. **FundEscrow.clar**: Manages a multi-signature escrow wallet where sponsorship funds are deposited and held until milestones are met.
4. **BudgetProposal.clar**: Allows organizers to propose budget allocations (e.g., for venues, artists, marketing) that sponsors can review.
5. **VotingGovernance.clar**: Enables sponsors to vote on proposals using tokens proportional to their contribution; includes quorum and deadline checks.
6. **ExpenditureTracker.clar**: Logs all expenditures with proofs (e.g., hashes of receipts), ensuring immutability and traceability.
7. **NFTPerks.clar**: Mints and distributes NFTs to sponsors as rewards, which can be used for event access or traded.
8. **AuditReporter.clar**: Generates on-chain reports for audits, allowing anyone to query transaction histories and verify compliance.

**For Festival Organizers**  
- Register your festival via `FestivalRegistry` with basic metadata.  
- Define sponsorship tiers in `SponsorshipTier`.  
- Propose budgets using `BudgetProposal`.  
- Track spends transparently with `ExpenditureTracker` by submitting hashed proofs.  
- Use `AuditReporter` to generate final reports post-event.  

**For Sponsors**  
- Contribute funds to the `FundEscrow` contract, specifying a tier.  
- Receive an NFT perk from `NFTPerks` upon confirmation.  
- Vote on proposals through `VotingGovernance` to influence how funds are used.  
- Monitor real-time updates via `ExpenditureTracker` and get alerts on milestones.  
- Verify everything publicly with `AuditReporter` for full transparency.  

**For Verifiers/Auditors**  
- Query any festival's details, votes, or expenditures on-chain.  
- Use `AuditReporter` to export immutable logs for external audits.  

That's it! Funds are released only after votes and milestones, building trust and encouraging more sponsorships for vibrant festivals. Deploy these contracts on Stacks for a truly decentralized experience.