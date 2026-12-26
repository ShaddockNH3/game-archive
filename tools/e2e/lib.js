// 测试里统一用的小断言工具
function makeChk() {
  let ok = true;
  function chk(cond, name, detail) {
    const pass = !!cond;
    if (!pass) ok = false;
    console.log((pass ? 'PASS ' : 'FAIL ') + name + (detail !== undefined && detail !== '' ? '  :: ' + detail : ''));
    return pass;
  }
  chk.ok = () => ok;
  return chk;
}

// 页面自己报错也要算失败
function chkErrors(chk, p) {
  return chk(p.errors.length === 0, '无控制台报错', p.errors.join(' | '));
}

module.exports = { makeChk, chkErrors };
