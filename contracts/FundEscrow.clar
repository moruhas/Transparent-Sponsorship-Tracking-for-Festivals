(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-AMOUNT u101)
(define-constant ERR-FESTIVAL-NOT-FOUND u102)
(define-constant ERR-ALREADY-LOCKED u103)
(define-constant ERR-NOT-LOCKED u104)
(define-constant ERR-INVALID-SIGNER u105)
(define-constant ERR-INVALID-MILESTONE u106)
(define-constant ERR-INSUFFICIENT-SIGNATURES u107)
(define-constant ERR-FUNDS-LOCKED u108)
(define-constant ERR-INVALID-FESTIVAL-ID u109)
(define-constant ERR-INVALID-SPONSOR u110)
(define-constant ERR-MILESTONE-NOT-APPROVED u111)
(define-constant ERR-INVALID-TIER u112)

(define-data-var min-signatures uint u2)
(define-data-var authority-contract (optional principal) none)

(define-map festivals
  uint
  { name: (string-utf8 100), organizer: principal, status: bool }
)

(define-map escrow-accounts
  uint
  {
    festival-id: uint,
    total-funds: uint,
    locked: bool,
    signers: (list 10 principal),
    signatures-required: uint
  }
)

(define-map contributions
  { festival-id: uint, sponsor: principal }
  { amount: uint, tier: (string-utf8 50), timestamp: uint }
)

(define-map withdrawals
  { festival-id: uint, milestone-id: uint }
  {
    amount: uint,
    recipient: principal,
    approved: bool,
    signatures: (list 10 principal),
    timestamp: uint
  }
)

(define-read-only (get-escrow (festival-id uint))
  (map-get? escrow-accounts festival-id)
)

(define-read-only (get-contribution (festival-id uint) (sponsor principal))
  (map-get? contributions { festival-id: festival-id, sponsor: sponsor })
)

(define-read-only (get-withdrawal (festival-id uint) (milestone-id uint))
  (map-get? withdrawals { festival-id: festival-id, milestone-id: milestone-id })
)

(define-private (validate-amount (amount uint))
  (if (> amount u0)
      (ok true)
      (err ERR-INVALID-AMOUNT))
)

(define-private (validate-festival-id (festival-id uint))
  (if (is-some (map-get? festivals festival-id))
      (ok true)
      (err ERR-FESTIVAL-NOT-FOUND))
)

(define-private (validate-signer (signer principal) (signers (list 10 principal)))
  (if (is-some (index-of signers signer))
      (ok true)
      (err ERR-INVALID-SIGNER))
)

(define-private (validate-signatures (current (list 10 principal)) (required uint))
  (if (>= (len current) required)
      (ok true)
      (err ERR-INSUFFICIENT-SIGNATURES))
)

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (asserts! (not (is-eq contract-principal 'SP000000000000000000002Q6VF78)) (err ERR-NOT-AUTHORIZED))
    (asserts! (is-none (var-get authority-contract)) (err ERR-NOT-AUTHORIZED))
    (var-set authority-contract (some contract-principal))
    (ok true)
  )
)

(define-public (set-min-signatures (new-min uint))
  (begin
    (asserts! (is-some (var-get authority-contract)) (err ERR-NOT-AUTHORIZED))
    (asserts! (and (> new-min u0) (<= new-min u10)) (err ERR-INVALID-AMOUNT))
    (var-set min-signatures new-min)
    (ok true)
  )
)

(define-public (create-escrow
  (festival-id uint)
  (signers (list 10 principal))
  (signatures-required uint)
)
  (begin
    (try! (validate-festival-id festival-id))
    (asserts! (is-none (map-get? escrow-accounts festival-id)) (err ERR-ALREADY-LOCKED))
    (asserts! (and (> signatures-required u0) (<= signatures-required (len signers))) (err ERR-INVALID-AMOUNT))
    (asserts! (<= (len signers) u10) (err ERR-INVALID-SIGNER))
    (map-set escrow-accounts festival-id
      {
        festival-id: festival-id,
        total-funds: u0,
        locked: false,
        signers: signers,
        signatures-required: signatures-required
      }
    )
    (print { event: "escrow-created", festival-id: festival-id })
    (ok true)
  )
)

(define-public (deposit-funds
  (festival-id uint)
  (amount uint)
  (tier (string-utf8 50))
)
  (begin
    (try! (validate-festival-id festival-id))
    (try! (validate-amount amount))
    (let ((escrow (unwrap! (map-get? escrow-accounts festival-id) (err ERR-FESTIVAL-NOT-FOUND))))
      (asserts! (not (get locked escrow)) (err ERR-FUNDS-LOCKED))
      (try! (stx-transfer? amount tx-sender (as-contract tx-sender)))
      (map-set contributions { festival-id: festival-id, sponsor: tx-sender }
        { amount: amount, tier: tier, timestamp: block-height }
      )
      (map-set escrow-accounts festival-id
        (merge escrow { total-funds: (+ (get total-funds escrow) amount) })
      )
      (print { event: "funds-deposited", festival-id: festival-id, sponsor: tx-sender, amount: amount })
      (ok true)
    )
  )
)

(define-public (lock-escrow (festival-id uint))
  (let ((escrow (unwrap! (map-get? escrow-accounts festival-id) (err ERR-FESTIVAL-NOT-FOUND))))
    (asserts! (not (get locked escrow)) (err ERR-ALREADY-LOCKED))
    (asserts! (> (get total-funds escrow) u0) (err ERR-INVALID-AMOUNT))
    (map-set escrow-accounts festival-id
      (merge escrow { locked: true })
    )
    (print { event: "escrow-locked", festival-id: festival-id })
    (ok true)
  )
)

(define-public (sign-withdrawal
  (festival-id uint)
  (milestone-id uint)
  (amount uint)
  (recipient principal)
)
  (let ((escrow (unwrap! (map-get? escrow-accounts festival-id) (err ERR-FESTIVAL-NOT-FOUND))))
    (try! (validate-festival-id festival-id))
    (try! (validate-amount amount))
    (try! (validate-signer tx-sender (get signers escrow)))
    (asserts! (get locked escrow) (err ERR-NOT-LOCKED))
    (asserts! (<= amount (get total-funds escrow)) (err ERR-INVALID-AMOUNT))
    (let ((withdrawal (default-to
                        { amount: u0, recipient: recipient, approved: false, signatures: (list tx-sender), timestamp: block-height }
                        (map-get? withdrawals { festival-id: festival-id, milestone-id: milestone-id }))))
      (asserts! (not (get approved withdrawal)) (err ERR-MILESTONE-NOT-APPROVED))
      (let ((new-signatures (unwrap! (as-max-len? (append (get signatures withdrawal) tx-sender) u10) (err ERR-INVALID-SIGNER))))
        (map-set withdrawals { festival-id: festival-id, milestone-id: milestone-id }
          (merge withdrawal { signatures: new-signatures, amount: amount, recipient: recipient })
        )
        (try! (validate-signatures new-signatures (get signatures-required escrow)))
        (map-set withdrawals { festival-id: festival-id, milestone-id: milestone-id }
          (merge withdrawal { approved: true, signatures: new-signatures, timestamp: block-height })
        )
        (try! (as-contract (stx-transfer? amount tx-sender recipient)))
        (map-set escrow-accounts festival-id
          (merge escrow { total-funds: (- (get total-funds escrow) amount) })
        )
        (print { event: "withdrawal-signed", festival-id: festival-id, milestone-id: milestone-id, signer: tx-sender })
        (ok true)
      )
    )
  )
)