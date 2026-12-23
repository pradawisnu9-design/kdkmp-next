import assert from "node:assert/strict";
import test from "node:test";
import { hasTenantAccess } from "./tenant-access.ts";

test("manager access is bound to the assigned organization and KDKMP", () => {
  const manager = { role: "manager", organization_id: 12 };
  assert.equal(hasTenantAccess(manager, [31], 12, 31), true);
  assert.equal(hasTenantAccess(manager, [31], 99, 31), false);
  assert.equal(hasTenantAccess(manager, [31], 12, 32), false);
});

test("area admin access is bound to membership KDKMPs", () => {
  const admin = { role: "area_admin", organization_id: 12 };
  assert.equal(hasTenantAccess(admin, [31, 32], 12, 32), true);
  assert.equal(hasTenantAccess(admin, [31, 32], 12, 33), false);
});

test("only a global super admin can cross organization boundaries", () => {
  assert.equal(hasTenantAccess({ role: "super_admin", organization_id: null }, null, 99, 81), true);
  assert.equal(hasTenantAccess({ role: "super_admin", organization_id: 12 }, [31], 99, 81), false);
  assert.equal(hasTenantAccess({ role: "manager", organization_id: 12 }, [31], null, 31), false);
});
