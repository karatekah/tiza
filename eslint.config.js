'use strict';
module.exports=[{
  files:['**/*.js'],
  languageOptions:{sourceType:'commonjs',ecmaVersion:2024},
  rules:{
    'no-debugger':'error','no-dupe-args':'error','no-dupe-keys':'error','no-duplicate-case':'error',
    'no-unsafe-finally':'error','no-unreachable':'error','no-async-promise-executor':'error',
    'no-constant-binary-expression':'error','no-self-assign':'error','no-func-assign':'error',
    'no-eval':'error','no-new-func':'error','no-promise-executor-return':'off','valid-typeof':'error'
  }
}];
