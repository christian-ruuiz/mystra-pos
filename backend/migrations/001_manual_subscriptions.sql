-- Manual subscription management for RestroPro
-- Does not modify existing Stripe or Paystack records.

ALTER TABLE tenants
ADD COLUMN subscription_mode VARCHAR(20) DEFAULT NULL;

CREATE TABLE subscription_payments (
    id INT NOT NULL AUTO_INCREMENT,
    tenant_id INT NOT NULL,
    plan_id INT DEFAULT NULL,

    amount DECIMAL(10,2) NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'EUR',
    frequency ENUM('monthly','yearly') NOT NULL,

    payment_method VARCHAR(30) NOT NULL,
    payment_reference VARCHAR(255) DEFAULT NULL,
    notes TEXT DEFAULT NULL,

    paid_at DATETIME NOT NULL,
    starts_on DATETIME NOT NULL,
    expires_on DATETIME NOT NULL,

    created_by VARCHAR(255) DEFAULT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    KEY idx_subscription_payments_tenant (tenant_id),
    KEY idx_subscription_payments_plan (plan_id),
    KEY idx_subscription_payments_paid_at (paid_at),

    CONSTRAINT fk_subscription_payments_tenant
        FOREIGN KEY (tenant_id) REFERENCES tenants(id)
        ON DELETE CASCADE ON UPDATE CASCADE,

    CONSTRAINT fk_subscription_payments_plan
        FOREIGN KEY (plan_id) REFERENCES plans(id)
        ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
