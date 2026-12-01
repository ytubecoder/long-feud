/**
 * Test-only deployer. Records every validate and commit call.
 * `validate` and `commit` may be a result object or a function of the call.
 */
export function createFakeDeployer(options = {}) {
  const validateResult = options.validate ?? options.validateResult ?? {
    ok: true,
    transform: { position: { x: 0, y: 0, z: 0 } },
  };
  const commitResult = options.commit ?? options.commitResult ?? {
    ok: true,
    objectId: 'deployed-1',
  };
  const fake = {
    calls: [],
    validate(world, request) {
      fake.calls.push({ op: 'validate', world, request });
      return typeof validateResult === 'function' ? validateResult(world, request) : validateResult;
    },
    commit(world, request, transform) {
      fake.calls.push({ op: 'commit', world, request, transform });
      return typeof commitResult === 'function' ? commitResult(world, request, transform) : commitResult;
    },
  };
  return fake;
}
