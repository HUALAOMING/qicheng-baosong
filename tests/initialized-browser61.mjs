// Business-flow suites start as a returning synthetic user. Access and release
// announcement suites exercise the actual first-run dialogs separately.
export function initializedBrowserState61(url) {
  return {cookies:[], origins:[{
    origin:new URL(url).origin,
    localStorage:[
      {name:'qicheng-access-profile:qicheng-v4',value:JSON.stringify({
        name:'合成测试学生',grade:'测试年级',school:'测试学校',initialized:true
      })},
      {name:'qicheng-release-notice:qicheng-v4:6.1.0',value:'seen'}
    ]
  }]};
}
