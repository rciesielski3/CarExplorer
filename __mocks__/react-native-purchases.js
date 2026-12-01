/* eslint-env jest */
// Jest mock for RevenueCat. Tests set per-case behaviour on the jest.fn()s.
const Purchases = {
  configure: jest.fn(),
  getCustomerInfo: jest.fn(() => Promise.resolve({ entitlements: { active: {} } })),
  addCustomerInfoUpdateListener: jest.fn(),
  removeCustomerInfoUpdateListener: jest.fn(),
  getProducts: jest.fn(() => Promise.resolve([])),
  purchaseStoreProduct: jest.fn(),
  restorePurchases: jest.fn(() => Promise.resolve({ entitlements: { active: {} } })),
};

const PURCHASES_ERROR_CODE = {
  PURCHASE_CANCELLED_ERROR: "1",
  PRODUCT_ALREADY_PURCHASED_ERROR: "6",
  PAYMENT_PENDING_ERROR: "20",
};

module.exports = {
  __esModule: true,
  default: Purchases,
  PURCHASES_ERROR_CODE,
};
