import{a as e,c as t,i as n,l as r,t as i}from"./index-CV92GpUm.js";var a;function o(e,t,n,r,i,a){var o,c,d,f,p,m,h,g=Symbol.metadata||Symbol.for(`Symbol.metadata`),_=Object.defineProperty,v=Object.create,y=[v(null),v(null)],b=t.length;function x(t,n,r){return function(i,a){n&&(a=i,i=e);for(var o=0;o<t.length;o++)a=t[o].apply(i,r?[a]:[]);return r?a:i}}function S(e,t,n,r){if(typeof e!=`function`&&(r||e!==void 0))throw TypeError(t+` must `+(n||`be`)+` a function`+(r?``:` or undefined`));return e}function C(e,t,n,r,i,a,s,u,d,f,p){function m(e){if(!p(e))throw TypeError(`Attempted to access private element on non-instance`)}var h=[].concat(t[0]),g=t[3],v=!s,b=i===1,C=i===3,w=i===4,T=i===2;function E(t,n,r){return function(i,a){return n&&(a=i,i=e),r&&r(i),D[t].call(i,a)}}if(!v){var D={},O=[],k=C?`get`:w||b?`set`:`value`;if(d?(f||b?D={get:l(function(){return g(this)},r,`get`),set:function(e){t[4](this,e)}}:D[k]=g,f||l(D[k],r,T?``:k)):f||(D=Object.getOwnPropertyDescriptor(e,r)),!f&&!d){if((c=y[+u][r])&&(c^i)!==7)throw Error(`Decorating two elements with the same name (`+D[k].name+`) is not supported yet`);y[+u][r]=i<3?1:i}}for(var A=e,j=h.length-1;j>=0;j-=n?2:1){var M=S(h[j],`A decorator`,`be`,!0),N=n?h[j-1]:void 0,P={},F={kind:[`field`,`accessor`,`method`,`getter`,`setter`,`class`][i],name:r,metadata:o,addInitializer:function(e,t){if(e.v)throw TypeError(`attempted to call addInitializer after decoration was finished`);S(t,`An initializer`,`be`,!0),a.push(t)}.bind(null,P)};if(v)c=M.call(N,A,F),P.v=1,S(c,`class decorators`,`return`)&&(A=c);else if(F.static=u,F.private=d,c=F.access={has:d?p.bind():function(e){return r in e}},w||(c.get=d?T?function(e){return m(e),D.value}:E(`get`,0,m):function(e){return e[r]}),T||C||(c.set=d?E(`set`,0,m):function(e,t){e[r]=t}),A=M.call(N,b?{get:D.get,set:D.set}:D[k],F),P.v=1,b){if(typeof A==`object`&&A)(c=S(A.get,`accessor.get`))&&(D.get=c),(c=S(A.set,`accessor.set`))&&(D.set=c),(c=S(A.init,`accessor.init`))&&O.unshift(c);else if(A!==void 0)throw TypeError(`accessor decorators must return an object with get, set, or init properties or undefined`)}else S(A,(f?`field`:`method`)+` decorators`,`return`)&&(f?O.unshift(A):D[k]=A)}return i<2&&s.push(x(O,u,1),x(a,u,0)),f||v||(d?b?s.splice(-1,0,E(`get`,u),E(`set`,u)):s.push(T?D[k]:S.call.bind(D[k])):_(e,r,D)),A}function w(e){return _(e,g,{configurable:!0,enumerable:!0,value:o})}return a!==void 0&&(o=a[g]),o=v(o??null),p=[],m=function(e){e&&p.push(x(e))},h=function(t,r){for(var a=0;a<n.length;a++){var o=n[a],c=o[1],l=7&c;if((8&c)==t&&!l==r){var m=o[2],h=!!o[3],g=16&c;C(t?e:e.prototype,o,g,h?`#`+m:s(m),l,l<2?[]:t?f||=[]:d||=[],p,!!t,h,r,t&&h?function(t){return u(t)===e}:i)}}},h(8,0),h(0,0),h(8,1),h(0,1),m(d),m(f),c=p,b||w(e),{e:c,get c(){var n=[];return b&&[w(e=C(e,[t],r,e.name,5,n)),x(n,1)]}}}function s(e){var t=c(e,`string`);return typeof t==`symbol`?t:t+``}function c(e,t){if(typeof e!=`object`||!e)return e;var n;if(typeof Symbol<`u`&&(n=e[Symbol.toPrimitive])!==void 0){var r=n.call(e,t||`default`);if(typeof r!=`object`)return r;throw TypeError(`@@toPrimitive must return a primitive value.`)}return(t===`string`?String:Number)(e)}function l(e,t,n){typeof t==`symbol`&&(t=(t=t.description)?`[`+t+`]`:``);try{Object.defineProperty(e,"name",{configurable:!0,value:n?n+` `+t:t})}catch{}return e}function u(e){if(Object(e)!==e)throw TypeError(`right-hand side of 'in' should be an object, got `+(e===null?`null`:typeof e));return e}var d;(class{static{[d,a]=o(this,[e({selector:`tk-code-block`,template:[{kind:`element`,name:`pre`,children:[{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[``,``],expressions:[{kind:`call`,callee:{kind:`property`,receiver:{kind:`component`},name:`code`},args:[]}]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1}],attributes:[{name:`class`,value:`code`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1}]})],[]).c}code=n.optional(``);static{a()}});var f;function p(e,t,n,r,i,a){var o,s,c,l,u,d,f,p=Symbol.metadata||Symbol.for(`Symbol.metadata`),h=Object.defineProperty,v=Object.create,y=[v(null),v(null)],b=t.length;function x(t,n,r){return function(i,a){n&&(a=i,i=e);for(var o=0;o<t.length;o++)a=t[o].apply(i,r?[a]:[]);return r?a:i}}function S(e,t,n,r){if(typeof e!=`function`&&(r||e!==void 0))throw TypeError(t+` must `+(n||`be`)+` a function`+(r?``:` or undefined`));return e}function C(e,t,n,r,i,a,c,l,u,d,f){function p(e){if(!f(e))throw TypeError(`Attempted to access private element on non-instance`)}var m=[].concat(t[0]),_=t[3],v=!c,b=i===1,C=i===3,w=i===4,T=i===2;function E(t,n,r){return function(i,a){return n&&(a=i,i=e),r&&r(i),D[t].call(i,a)}}if(!v){var D={},O=[],k=C?`get`:w||b?`set`:`value`;if(u?(d||b?D={get:g(function(){return _(this)},r,`get`),set:function(e){t[4](this,e)}}:D[k]=_,d||g(D[k],r,T?``:k)):d||(D=Object.getOwnPropertyDescriptor(e,r)),!d&&!u){if((s=y[+l][r])&&(s^i)!==7)throw Error(`Decorating two elements with the same name (`+D[k].name+`) is not supported yet`);y[+l][r]=i<3?1:i}}for(var A=e,j=m.length-1;j>=0;j-=n?2:1){var M=S(m[j],`A decorator`,`be`,!0),N=n?m[j-1]:void 0,P={},F={kind:[`field`,`accessor`,`method`,`getter`,`setter`,`class`][i],name:r,metadata:o,addInitializer:function(e,t){if(e.v)throw TypeError(`attempted to call addInitializer after decoration was finished`);S(t,`An initializer`,`be`,!0),a.push(t)}.bind(null,P)};if(v)s=M.call(N,A,F),P.v=1,S(s,`class decorators`,`return`)&&(A=s);else if(F.static=l,F.private=u,s=F.access={has:u?f.bind():function(e){return r in e}},w||(s.get=u?T?function(e){return p(e),D.value}:E(`get`,0,p):function(e){return e[r]}),T||C||(s.set=u?E(`set`,0,p):function(e,t){e[r]=t}),A=M.call(N,b?{get:D.get,set:D.set}:D[k],F),P.v=1,b){if(typeof A==`object`&&A)(s=S(A.get,`accessor.get`))&&(D.get=s),(s=S(A.set,`accessor.set`))&&(D.set=s),(s=S(A.init,`accessor.init`))&&O.unshift(s);else if(A!==void 0)throw TypeError(`accessor decorators must return an object with get, set, or init properties or undefined`)}else S(A,(d?`field`:`method`)+` decorators`,`return`)&&(d?O.unshift(A):D[k]=A)}return i<2&&c.push(x(O,l,1),x(a,l,0)),d||v||(u?b?c.splice(-1,0,E(`get`,l),E(`set`,l)):c.push(T?D[k]:S.call.bind(D[k])):h(e,r,D)),A}function w(e){return h(e,p,{configurable:!0,enumerable:!0,value:o})}return a!==void 0&&(o=a[p]),o=v(o??null),u=[],d=function(e){e&&u.push(x(e))},f=function(t,r){for(var a=0;a<n.length;a++){var o=n[a],s=o[1],d=7&s;if((8&s)==t&&!d==r){var f=o[2],p=!!o[3],h=16&s;C(t?e:e.prototype,o,h,p?`#`+f:m(f),d,d<2?[]:t?l||=[]:c||=[],u,!!t,p,r,t&&p?function(t){return _(t)===e}:i)}}},f(8,0),f(0,0),f(8,1),f(0,1),d(c),d(l),s=u,b||w(e),{e:s,get c(){var n=[];return b&&[w(e=C(e,[t],r,e.name,5,n)),x(n,1)]}}}function m(e){var t=h(e,`string`);return typeof t==`symbol`?t:t+``}function h(e,t){if(typeof e!=`object`||!e)return e;var n;if(typeof Symbol<`u`&&(n=e[Symbol.toPrimitive])!==void 0){var r=n.call(e,t||`default`);if(typeof r!=`object`)return r;throw TypeError(`@@toPrimitive must return a primitive value.`)}return(t===`string`?String:Number)(e)}function g(e,t,n){typeof t==`symbol`&&(t=(t=t.description)?`[`+t+`]`:``);try{Object.defineProperty(e,"name",{configurable:!0,value:n?n+` `+t:t})}catch{}return e}function _(e){if(Object(e)!==e)throw TypeError(`right-hand side of 'in' should be an object, got `+(e===null?`null`:typeof e));return e}var v=`tinker new shop`,y=`cd shop
npm install
npm run dev`,b=`shop/
  index.html        the page, with the root element <app-root>
  package.json      the scripts dev, build, preview, typecheck and test
  tinker.json       the settings: the selector prefix (and the test runner, if not vitest)
  vite.config.ts    the build settings, from @tinker/compiler
  tsconfig.json     strict TypeScript for src/ and vite.config.ts
  .gitignore        node_modules/, dist/ and logs
  README.md         the commands of the app
  src/main.ts       bootstraps the root component
  src/app.ts        the root component, App`,x=`tinker new my-shop
tinker new My_Shop`,S=`tinker new shop --dir examples`,C=`tinker new shop --prefix sh`,w=`tinker new shop                       # vitest, the default
tinker new shop --test-runner node    # Node's built-in test runner`,T=`tinker new shop --install`,E=`npm install
npm run build -w @tinker/compiler
npm run build -w @tinker/cli
cd examples
npx tinker new shop
cd shop
npm install
npm run dev`,D;(class{static{[D,f]=p(this,[e({selector:`tk-creating-a-project`,styles:`
    tk-creating-a-project { display: block; max-width: 46rem; }
    .guide-table {
      width: 100%;
      margin-top: 1rem;
      border-collapse: collapse;
      font-size: 0.95rem;
    }
    .guide-table th,
    .guide-table td {
      text-align: left;
      padding: 0.5rem 0.6rem;
      border-bottom: 1px solid var(--border);
      vertical-align: top;
    }
    .guide-table th { color: var(--muted); font-weight: 600; }
    .guide-table td:first-child { white-space: nowrap; }
  `,template:[{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}},{kind:`element`,name:`article`,children:[{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`Guides · Chapter 1`],expressions:[]}}],attributes:[{name:`class`,value:`eyebrow`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`h1`,children:[{kind:`text`,interpolation:{strings:[`Creating a project`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A Tinker app starts with one command, `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`tinker new`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. The first section is the
        simplest use. The rest covers each option the command takes.
      `],expressions:[]}}],attributes:[{name:`class`,value:`lede`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`The simplest use`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        Run `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`tinker new`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` with a name. It writes a new app into a folder of that name,
        in the folder you run it from.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`quickStart`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`Then, in the app's folder, install its packages and start it:`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`quickStartNext`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The page shows the app's name, `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`shop`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, from the root component in
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`src/app.ts`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`npm run dev`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` serves the app until you stop it.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`strong`,children:[{kind:`text`,interpolation:{strings:[`Note:`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` Tinker's packages are private, so a new app can install them only
        inside this repository. The section "Inside this repository" below shows how.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`What it writes`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The app is complete: every file it needs is written, and nothing else is needed before
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`npm install`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`written`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`The options`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        Each option goes after `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`tinker new`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, with the name. The options can come before
        the name too. The sections below take them one at a time.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`The name`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The name is a package name: lower case letters, digits and dashes, starting with a letter.
        It is the folder's name, and the app's title.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`nameExamples`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The second command stops with exit code 2, and says:
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`"My_Shop" is not a valid app name: use lower case letters, digits and dashes`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`.
        Nothing is written.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Where the app goes: `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`--dir`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`--dir`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` names the folder to write the app into. The default is the folder you run
        the command in. The folder is created if it does not exist.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`dirExample`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        That writes the app to `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`examples/shop`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. If `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`examples/shop`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` already
        exists and is not empty, the command stops with exit code 2 and writes nothing, so no file
        is overwritten.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`The selector prefix: `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`--prefix`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The prefix starts the selector of each component. It is lower case letters and digits,
        starting with a letter, and the default is `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`app`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. The root component's selector
        is the prefix followed by `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`-root`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`prefixExample`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        That gives the root component the selector `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`sh-root`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, and `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`index.html`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        holds `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`<sh-root>`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. The prefix is stored in `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`tinker.json`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, which
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`tinker generate`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` reads, so a component generated later gets a selector such as
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`sh-cart`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`The test runner: `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`--test-runner`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The app's tests run with vitest by default: `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`npm test`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` runs `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`vitest run`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`.
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`--test-runner node`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` uses Node's built-in test runner instead, which needs Node
        22.6 or later and no test framework.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`testRunnerExamples`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Installing at once: `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`--install`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`--install`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` runs `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`npm install`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` in the new app, after it is written.
        When the install succeeds, the command says to run `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`npm run dev`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` in the app.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`installExample`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Inside this repository`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A new app depends on Tinker's packages, which are private, so `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`npm install`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` can
        link them only inside this repository's workspace. The root `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`package.json`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` lists
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`examples/*`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, so the app goes in `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`examples/`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. Do these steps once, in
        this repository:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`ul`,children:[{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`li`,children:[{kind:`text`,interpolation:{strings:[`
          Install the packages of the workspace, then build the compiler, which the app's build
          reads, and the CLI, which the `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`tinker`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` command runs.
        `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`li`,children:[{kind:`text`,interpolation:{strings:[`Create the app in `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`examples/`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, then install and run it there.`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`inRepository`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Exit codes`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`The command reports its result with its exit code. Its messages go to stderr.`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`table`,children:[{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`thead`,children:[{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`tr`,children:[{kind:`element`,name:`th`,children:[{kind:`text`,interpolation:{strings:[`Code`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`element`,name:`th`,children:[{kind:`text`,interpolation:{strings:[`Meaning`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`tbody`,children:[{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`tr`,children:[{kind:`text`,interpolation:{strings:[`
            `],expressions:[]}},{kind:`element`,name:`td`,children:[{kind:`text`,interpolation:{strings:[`0`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
            `],expressions:[]}},{kind:`element`,name:`td`,children:[{kind:`text`,interpolation:{strings:[`The app is written, and installed too with `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`--install`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`.`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`tr`,children:[{kind:`text`,interpolation:{strings:[`
            `],expressions:[]}},{kind:`element`,name:`td`,children:[{kind:`text`,interpolation:{strings:[`1`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
            `],expressions:[]}},{kind:`element`,name:`td`,children:[{kind:`text`,interpolation:{strings:[`
              `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`--install`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` was given and `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`npm install`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` failed. The app is still
              written: run `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`npm install`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` in its folder.
            `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`tr`,children:[{kind:`text`,interpolation:{strings:[`
            `],expressions:[]}},{kind:`element`,name:`td`,children:[{kind:`text`,interpolation:{strings:[`2`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
            `],expressions:[]}},{kind:`element`,name:`td`,children:[{kind:`text`,interpolation:{strings:[`
              A usage or input error: no name, an extra argument, an invalid name, prefix or test
              runner, an unknown option, or a folder that exists and is not empty. Nothing is
              written.
            `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}}],attributes:[{name:`class`,value:`guide-table`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The full reference of the command, with `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`dev`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`build`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` and
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`preview`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, is in `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`docs/cli.md`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` in the repository.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}}],attributes:[{name:`class`,value:`chapter`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
  `],expressions:[]}}],imports:[d]})],[]).c}quickStart=v;quickStartNext=y;written=b;nameExamples=x;dirExample=S;prefixExample=C;testRunnerExamples=w;installExample=T;inRepository=E;static{f()}});var O;function k(e,t,n,r,i,a){var o,s,c,l,u,d,f,p=Symbol.metadata||Symbol.for(`Symbol.metadata`),m=Object.defineProperty,h=Object.create,g=[h(null),h(null)],_=t.length;function v(t,n,r){return function(i,a){n&&(a=i,i=e);for(var o=0;o<t.length;o++)a=t[o].apply(i,r?[a]:[]);return r?a:i}}function y(e,t,n,r){if(typeof e!=`function`&&(r||e!==void 0))throw TypeError(t+` must `+(n||`be`)+` a function`+(r?``:` or undefined`));return e}function b(e,t,n,r,i,a,c,l,u,d,f){function p(e){if(!f(e))throw TypeError(`Attempted to access private element on non-instance`)}var h=[].concat(t[0]),_=t[3],b=!c,x=i===1,S=i===3,C=i===4,w=i===2;function T(t,n,r){return function(i,a){return n&&(a=i,i=e),r&&r(i),E[t].call(i,a)}}if(!b){var E={},D=[],O=S?`get`:C||x?`set`:`value`;if(u?(d||x?E={get:M(function(){return _(this)},r,`get`),set:function(e){t[4](this,e)}}:E[O]=_,d||M(E[O],r,w?``:O)):d||(E=Object.getOwnPropertyDescriptor(e,r)),!d&&!u){if((s=g[+l][r])&&(s^i)!==7)throw Error(`Decorating two elements with the same name (`+E[O].name+`) is not supported yet`);g[+l][r]=i<3?1:i}}for(var k=e,A=h.length-1;A>=0;A-=n?2:1){var j=y(h[A],`A decorator`,`be`,!0),N=n?h[A-1]:void 0,P={},F={kind:[`field`,`accessor`,`method`,`getter`,`setter`,`class`][i],name:r,metadata:o,addInitializer:function(e,t){if(e.v)throw TypeError(`attempted to call addInitializer after decoration was finished`);y(t,`An initializer`,`be`,!0),a.push(t)}.bind(null,P)};if(b)s=j.call(N,k,F),P.v=1,y(s,`class decorators`,`return`)&&(k=s);else if(F.static=l,F.private=u,s=F.access={has:u?f.bind():function(e){return r in e}},C||(s.get=u?w?function(e){return p(e),E.value}:T(`get`,0,p):function(e){return e[r]}),w||S||(s.set=u?T(`set`,0,p):function(e,t){e[r]=t}),k=j.call(N,x?{get:E.get,set:E.set}:E[O],F),P.v=1,x){if(typeof k==`object`&&k)(s=y(k.get,`accessor.get`))&&(E.get=s),(s=y(k.set,`accessor.set`))&&(E.set=s),(s=y(k.init,`accessor.init`))&&D.unshift(s);else if(k!==void 0)throw TypeError(`accessor decorators must return an object with get, set, or init properties or undefined`)}else y(k,(d?`field`:`method`)+` decorators`,`return`)&&(d?D.unshift(k):E[O]=k)}return i<2&&c.push(v(D,l,1),v(a,l,0)),d||b||(u?x?c.splice(-1,0,T(`get`,l),T(`set`,l)):c.push(w?E[O]:y.call.bind(E[O])):m(e,r,E)),k}function x(e){return m(e,p,{configurable:!0,enumerable:!0,value:o})}return a!==void 0&&(o=a[p]),o=h(o??null),u=[],d=function(e){e&&u.push(v(e))},f=function(t,r){for(var a=0;a<n.length;a++){var o=n[a],s=o[1],d=7&s;if((8&s)==t&&!d==r){var f=o[2],p=!!o[3],m=16&s;b(t?e:e.prototype,o,m,p?`#`+f:A(f),d,d<2?[]:t?l||=[]:c||=[],u,!!t,p,r,t&&p?function(t){return N(t)===e}:i)}}},f(8,0),f(0,0),f(8,1),f(0,1),d(c),d(l),s=u,_||x(e),{e:s,get c(){var n=[];return _&&[x(e=b(e,[t],r,e.name,5,n)),v(n,1)]}}}function A(e){var t=j(e,`string`);return typeof t==`symbol`?t:t+``}function j(e,t){if(typeof e!=`object`||!e)return e;var n;if(typeof Symbol<`u`&&(n=e[Symbol.toPrimitive])!==void 0){var r=n.call(e,t||`default`);if(typeof r!=`object`)return r;throw TypeError(`@@toPrimitive must return a primitive value.`)}return(t===`string`?String:Number)(e)}function M(e,t,n){typeof t==`symbol`&&(t=(t=t.description)?`[`+t+`]`:``);try{Object.defineProperty(e,"name",{configurable:!0,value:n?n+` `+t:t})}catch{}return e}function N(e){if(Object(e)!==e)throw TypeError(`right-hand side of 'in' should be an object, got `+(e===null?`null`:typeof e));return e}var P=`// package.json, in the app's dependencies, next to @tinker/core:
"@tinker/router": "*"

// then, in the app's folder:
npm install`,F=`tinker generate component home
tinker generate component about`,ee=`import type { Route } from "@tinker/router";
import { AboutComponent } from "./about/about.ts";
import { HomeComponent } from "./home/home.ts";

export const ROUTES: readonly Route[] = [
  { path: "", component: HomeComponent },
  { path: "about", component: AboutComponent },
];`,te=`import { bootstrap } from "@tinker/core";
import { provideRouter } from "@tinker/router";
import { App } from "./app.ts";
import { ROUTES } from "./routes.ts";

bootstrap(App, { providers: provideRouter(ROUTES) });`,ne=`import { Component } from "@tinker/core";
import { RouterLink, RouterOutlet } from "@tinker/router";

@Component({
  selector: "app-root",
  template: \`
    <nav>
      <a routerlink="/">Home</a>
      <a routerlink="/about">About</a>
    </nav>
    <router-outlet></router-outlet>
  \`,
  imports: [RouterLink, RouterOutlet],
})
export class App {}`,re=`// src/routes.ts: a route with a param is nested under its path
{
  path: "todos",
  loadChildren: () => Promise.resolve([{ path: ":id", component: TodoComponent }]),
},`,ie=`import { Component } from "@tinker/core";
import { routeParam } from "@tinker/router";

@Component({
  selector: "app-todo",
  template: \`<p i18n>Todo {{ id() }}</p>\`,
})
export class TodoComponent {
  readonly id = routeParam("id");
}`,ae=`import { Component, inject } from "@tinker/core";
import { AppPathBuilder, Router } from "@tinker/router";

@Component({
  selector: "app-home",
  providers: [AppPathBuilder],
  template: \`<button (click)="openTodo()">Open todo 3</button>\`,
})
export class HomeComponent {
  private readonly router = inject(Router);
  private readonly builder = inject(AppPathBuilder);

  openTodo(): void {
    void this.router.navigate(this.builder.to("todos", "3").build());
  }
}`,oe=`<nav>
  <a routerlink="/" routerLinkActive="active" [routerLinkActiveExact]="true">Home</a>
  <a routerlink="/about" routerLinkActive="active">About</a>
  <a routerlink="/todos/7">Todo 7</a>
</nav>`,se=`// src/routes.ts: a group route loads its routes the first time it is reached
{
  path: "shop",
  loadChildren: () => import("./shop/shop-routes.ts").then((module) => module.SHOP_ROUTES),
},`,ce=`import type { Route } from "@tinker/router";
import { ShopHomeComponent } from "./shop-home.ts";

export const SHOP_ROUTES: readonly Route[] = [{ path: "", component: ShopHomeComponent }];`,le=`// src/routes.ts: the catch-all route goes last, so it matches only what no other route takes
{ path: "**", component: MissingComponent },`,I;(class{static{[I,O]=k(this,[e({selector:`tk-routes-and-navigation`,template:[{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}},{kind:`element`,name:`article`,children:[{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`Guides · Chapter 4`],expressions:[]}}],attributes:[{name:`class`,value:`eyebrow`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`h1`,children:[{kind:`text`,interpolation:{strings:[`Routes and navigation`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The router shows a page for each URL. You list the routes once, give them to the router
        when the app starts, and show the page that matches in an outlet. The first section is the
        simplest use: two pages, each at its own URL. The rest covers parameters, navigating from
        code, lazy routes, and the page for a URL no route takes.
      `],expressions:[]}}],attributes:[{name:`class`,value:`lede`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`The simplest use`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The router is a package of its own. A generated app does not list it, so add it to the
        app's dependencies, and install again. In this repository, do this in the app inside
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`examples/`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, as chapter 1 describes:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`addRouter`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`Make the two pages with the generator:`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`generatePages`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        List the routes. A route with an empty path shows for the root URL. Its
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`component`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` is the page:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`routes`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`Give the routes to the router when the app starts, in `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`src/main.ts`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`:`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`main`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The root component shows links, and an outlet where the page of the current URL appears:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`app`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        Following the About link shows the About page at `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`/about`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. A link is an
        anchor with the `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`routerlink`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` attribute, and the router handles the click without
        a page reload.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Parameters`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A route path is one segment of the URL. A route for `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`/todos/7`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` is therefore
        nested: the route `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`todos`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` holds a route `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`:id`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, which takes any
        segment. The value of the param is read by the page with `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`routeParam`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, which
        returns a signal:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`paramRoute`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`todo`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`routeParam`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` takes the name of the param, without the colon. The page for
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`/todos/7`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` then shows Todo 7, and the page for `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`/todos/3`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` shows Todo 3.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Navigating from code`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        To move to a page from a method, inject the router, and build the destination with
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`AppPathBuilder`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. The builder is listed in the component's providers, and
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`navigate`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` takes the path it built:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`navigate`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`navigate`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` returns a promise of the outcome. The outcome says whether the
        navigation happened, or was cancelled, or was rejected, for example because no route takes
        the path. A rejected navigation changes nothing.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Links that show the current page`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`routerLinkActive`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` adds classes to a link while its page is shown. Without
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`routerLinkActiveExact`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, the link to `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`/todos`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` is also active on
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`/todos/7`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. Setting it to true makes the link active only for its own path:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`links`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Lazy routes`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A route can load its routes only when the URL reaches it. The code of those pages is then
        not part of the first download of the app. The example app's API reference works this way.
        The route has no component of its own, only the function that loads its routes:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`lazyRoute`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`shopRoutes`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`A URL no route takes`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A route with the path `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`**`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` takes any URL. Put it last: the router tries the
        routes in order, and the first one that takes the URL wins.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`notFound`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Guards and redirects`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A route can also decide whether a navigation may go on, with guards, or send it somewhere
        else, with a redirect route. These are described in the router's README, in the guards and
        redirects section of `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`packages/router/README.md`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}}],attributes:[{name:`class`,value:`chapter`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
  `],expressions:[]}}],imports:[d]})],[]).c}addRouter=P;generatePages=F;routes=ee;main=te;app=ne;paramRoute=re;todo=ie;navigate=ae;links=oe;lazyRoute=se;shopRoutes=ce;notFound=le;static{O()}});var L;function ue(e,t,n,r,i,a){var o,s,c,l,u,d,f,p=Symbol.metadata||Symbol.for(`Symbol.metadata`),m=Object.defineProperty,h=Object.create,g=[h(null),h(null)],_=t.length;function v(t,n,r){return function(i,a){n&&(a=i,i=e);for(var o=0;o<t.length;o++)a=t[o].apply(i,r?[a]:[]);return r?a:i}}function y(e,t,n,r){if(typeof e!=`function`&&(r||e!==void 0))throw TypeError(t+` must `+(n||`be`)+` a function`+(r?``:` or undefined`));return e}function b(e,t,n,r,i,a,c,l,u,d,f){function p(e){if(!f(e))throw TypeError(`Attempted to access private element on non-instance`)}var h=[].concat(t[0]),_=t[3],b=!c,x=i===1,S=i===3,C=i===4,w=i===2;function T(t,n,r){return function(i,a){return n&&(a=i,i=e),r&&r(i),E[t].call(i,a)}}if(!b){var E={},D=[],O=S?`get`:C||x?`set`:`value`;if(u?(d||x?E={get:R(function(){return _(this)},r,`get`),set:function(e){t[4](this,e)}}:E[O]=_,d||R(E[O],r,w?``:O)):d||(E=Object.getOwnPropertyDescriptor(e,r)),!d&&!u){if((s=g[+l][r])&&(s^i)!==7)throw Error(`Decorating two elements with the same name (`+E[O].name+`) is not supported yet`);g[+l][r]=i<3?1:i}}for(var k=e,A=h.length-1;A>=0;A-=n?2:1){var j=y(h[A],`A decorator`,`be`,!0),M=n?h[A-1]:void 0,N={},P={kind:[`field`,`accessor`,`method`,`getter`,`setter`,`class`][i],name:r,metadata:o,addInitializer:function(e,t){if(e.v)throw TypeError(`attempted to call addInitializer after decoration was finished`);y(t,`An initializer`,`be`,!0),a.push(t)}.bind(null,N)};if(b)s=j.call(M,k,P),N.v=1,y(s,`class decorators`,`return`)&&(k=s);else if(P.static=l,P.private=u,s=P.access={has:u?f.bind():function(e){return r in e}},C||(s.get=u?w?function(e){return p(e),E.value}:T(`get`,0,p):function(e){return e[r]}),w||S||(s.set=u?T(`set`,0,p):function(e,t){e[r]=t}),k=j.call(M,x?{get:E.get,set:E.set}:E[O],P),N.v=1,x){if(typeof k==`object`&&k)(s=y(k.get,`accessor.get`))&&(E.get=s),(s=y(k.set,`accessor.set`))&&(E.set=s),(s=y(k.init,`accessor.init`))&&D.unshift(s);else if(k!==void 0)throw TypeError(`accessor decorators must return an object with get, set, or init properties or undefined`)}else y(k,(d?`field`:`method`)+` decorators`,`return`)&&(d?D.unshift(k):E[O]=k)}return i<2&&c.push(v(D,l,1),v(a,l,0)),d||b||(u?x?c.splice(-1,0,T(`get`,l),T(`set`,l)):c.push(w?E[O]:y.call.bind(E[O])):m(e,r,E)),k}function x(e){return m(e,p,{configurable:!0,enumerable:!0,value:o})}return a!==void 0&&(o=a[p]),o=h(o??null),u=[],d=function(e){e&&u.push(v(e))},f=function(t,r){for(var a=0;a<n.length;a++){var o=n[a],s=o[1],d=7&s;if((8&s)==t&&!d==r){var f=o[2],p=!!o[3],m=16&s;b(t?e:e.prototype,o,m,p?`#`+f:de(f),d,d<2?[]:t?l||=[]:c||=[],u,!!t,p,r,t&&p?function(t){return pe(t)===e}:i)}}},f(8,0),f(0,0),f(8,1),f(0,1),d(c),d(l),s=u,_||x(e),{e:s,get c(){var n=[];return _&&[x(e=b(e,[t],r,e.name,5,n)),v(n,1)]}}}function de(e){var t=fe(e,`string`);return typeof t==`symbol`?t:t+``}function fe(e,t){if(typeof e!=`object`||!e)return e;var n;if(typeof Symbol<`u`&&(n=e[Symbol.toPrimitive])!==void 0){var r=n.call(e,t||`default`);if(typeof r!=`object`)return r;throw TypeError(`@@toPrimitive must return a primitive value.`)}return(t===`string`?String:Number)(e)}function R(e,t,n){typeof t==`symbol`&&(t=(t=t.description)?`[`+t+`]`:``);try{Object.defineProperty(e,"name",{configurable:!0,value:n?n+` `+t:t})}catch{}return e}function pe(e){if(Object(e)!==e)throw TypeError(`right-hand side of 'in' should be an object, got `+(e===null?`null`:typeof e));return e}var me=`tinker generate directive highlight`,he=`import { Directive, signal } from "@tinker/core";

@Directive({
  selector: "[app-highlight]",
  exportAs: "highlight",
  host: {
    "[class.highlighted]": "hovered()",
    "(mouseenter)": "enter()",
    "(mouseleave)": "leave()",
  },
})
export class HighlightDirective {
  readonly hovered = signal(false);

  enter(): void {
    this.hovered.set(true);
  }

  leave(): void {
    this.hovered.set(false);
  }
}`,ge=`<p app-highlight #hl="highlight" [class.note]="hl.hovered()">
  Hover me: {{ hl.hovered() ? "hovered" : "not hovered" }}
</p>`,_e=`import { Directive, inject, Injectable, input, signal } from "@tinker/core";

@Injectable()
export class TallyStore {
  readonly count = signal(0);
}

@Directive({
  selector: "[app-tally]",
  exportAs: "tally",
  host: {
    "[attr.title]": "label()",
    "(click)": "bump()",
  },
  providers: [TallyStore],
})
export class TallyDirective {
  readonly label = input.optional("Click to count");
  private readonly store = inject(TallyStore);

  readonly count = this.store.count;

  bump(): void {
    this.store.count.update((count) => count + 1);
  }
}`,ve=`<button app-tally label="First" #first="tally">First: {{ first.count() }}</button>
<button app-tally label="Second" #second="tally">Second: {{ second.count() }}</button>`,ye=`// the component that uses the directives lists them in its imports:
imports: [HighlightDirective, TallyDirective],`,z;(class{static{[z,L]=ue(this,[e({selector:`tk-directives`,template:[{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}},{kind:`element`,name:`article`,children:[{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`Guides · Chapter 8`],expressions:[]}}],attributes:[{name:`class`,value:`eyebrow`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`h1`,children:[{kind:`text`,interpolation:{strings:[`Directives`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A directive adds behaviour to an element that is already in the template: a class that
        follows the pointer, a click that counts, a title. It is put on the element as an attribute.
        The first section is the simplest use: a generated directive on a paragraph.
      `],expressions:[]}}],attributes:[{name:`class`,value:`lede`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`The simplest use`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        Run `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`tinker generate directive`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` with a name. It writes a directive whose selector
        is the app's prefix, a dash, and the name, in brackets, so it matches an attribute of that
        name. It is added to the root component's imports:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`generate`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The generated class has no behaviour yet. This one marks its element while the pointer is
        over it, by listening to the mouse events and binding a class to a signal:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`highlight`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        Put the attribute on any element. The reference `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`#hl`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` names the directive, so the
        template can read its signal:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`useHighlight`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Host bindings and listeners`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`host`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` option of the decorator binds things to the element the directive is
        on. A key in brackets binds a property or a class, or an attribute such as
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`[attr.title]`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. A key in parentheses listens to an event, and calls a method of
        the directive. The directive's own methods are the handlers, so they can change its signals.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Inputs set by an attribute`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        An input of a directive is declared with `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`input`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, as in a component. The
        attribute with the name of the input sets it, as a plain string, or a binding sets it to a
        value. The next directive sets the title of its button from a `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`label`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` attribute:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`tally`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The second button in the template below has its own count and its own label, because each
        element gets its own copy of the directive's providers. The reference
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`#first="tally"`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` reads the directive's `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`exportAs`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` name, so the template
        can read `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`count`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` from it:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`useTally`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`imports`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Services per element`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A directive lists the services it needs in its `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`providers`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. Each element that has
        the directive gets its own instance, and the directive and the directives on the same element
        and its children can inject it. The counts above are separate because of this.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Mistakes the build catches`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A reference that names an `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`exportAs`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` no directive on the element has stops the
        build, and names the element. Writing `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`#first="tally"`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` where the directive does not
        declare `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`tally`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` gives an error such as "no directive on the button is exported as
        tally". Fix the name in the directive, or in the template, so the two match.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Testing a directive`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A directive is tested inside a small component that uses it. The testing chapter shows how.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}}],attributes:[{name:`class`,value:`chapter`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
  `],expressions:[]}}],imports:[d]})],[]).c}generate=me;highlight=he;useHighlight=ge;tally=_e;useTally=ve;imports=ye;static{L()}});var B;function be(e,t,n,r,i,a){var o,s,c,l,u,d,f,p=Symbol.metadata||Symbol.for(`Symbol.metadata`),m=Object.defineProperty,h=Object.create,g=[h(null),h(null)],_=t.length;function v(t,n,r){return function(i,a){n&&(a=i,i=e);for(var o=0;o<t.length;o++)a=t[o].apply(i,r?[a]:[]);return r?a:i}}function y(e,t,n,r){if(typeof e!=`function`&&(r||e!==void 0))throw TypeError(t+` must `+(n||`be`)+` a function`+(r?``:` or undefined`));return e}function b(e,t,n,r,i,a,c,l,u,d,f){function p(e){if(!f(e))throw TypeError(`Attempted to access private element on non-instance`)}var h=[].concat(t[0]),_=t[3],b=!c,x=i===1,S=i===3,C=i===4,w=i===2;function T(t,n,r){return function(i,a){return n&&(a=i,i=e),r&&r(i),E[t].call(i,a)}}if(!b){var E={},D=[],O=S?`get`:C||x?`set`:`value`;if(u?(d||x?E={get:V(function(){return _(this)},r,`get`),set:function(e){t[4](this,e)}}:E[O]=_,d||V(E[O],r,w?``:O)):d||(E=Object.getOwnPropertyDescriptor(e,r)),!d&&!u){if((s=g[+l][r])&&(s^i)!==7)throw Error(`Decorating two elements with the same name (`+E[O].name+`) is not supported yet`);g[+l][r]=i<3?1:i}}for(var k=e,A=h.length-1;A>=0;A-=n?2:1){var j=y(h[A],`A decorator`,`be`,!0),M=n?h[A-1]:void 0,N={},P={kind:[`field`,`accessor`,`method`,`getter`,`setter`,`class`][i],name:r,metadata:o,addInitializer:function(e,t){if(e.v)throw TypeError(`attempted to call addInitializer after decoration was finished`);y(t,`An initializer`,`be`,!0),a.push(t)}.bind(null,N)};if(b)s=j.call(M,k,P),N.v=1,y(s,`class decorators`,`return`)&&(k=s);else if(P.static=l,P.private=u,s=P.access={has:u?f.bind():function(e){return r in e}},C||(s.get=u?w?function(e){return p(e),E.value}:T(`get`,0,p):function(e){return e[r]}),w||S||(s.set=u?T(`set`,0,p):function(e,t){e[r]=t}),k=j.call(M,x?{get:E.get,set:E.set}:E[O],P),N.v=1,x){if(typeof k==`object`&&k)(s=y(k.get,`accessor.get`))&&(E.get=s),(s=y(k.set,`accessor.set`))&&(E.set=s),(s=y(k.init,`accessor.init`))&&D.unshift(s);else if(k!==void 0)throw TypeError(`accessor decorators must return an object with get, set, or init properties or undefined`)}else y(k,(d?`field`:`method`)+` decorators`,`return`)&&(d?D.unshift(k):E[O]=k)}return i<2&&c.push(v(D,l,1),v(a,l,0)),d||b||(u?x?c.splice(-1,0,T(`get`,l),T(`set`,l)):c.push(w?E[O]:y.call.bind(E[O])):m(e,r,E)),k}function x(e){return m(e,p,{configurable:!0,enumerable:!0,value:o})}return a!==void 0&&(o=a[p]),o=h(o??null),u=[],d=function(e){e&&u.push(v(e))},f=function(t,r){for(var a=0;a<n.length;a++){var o=n[a],s=o[1],d=7&s;if((8&s)==t&&!d==r){var f=o[2],p=!!o[3],m=16&s;b(t?e:e.prototype,o,m,p?`#`+f:xe(f),d,d<2?[]:t?l||=[]:c||=[],u,!!t,p,r,t&&p?function(t){return Ce(t)===e}:i)}}},f(8,0),f(0,0),f(8,1),f(0,1),d(c),d(l),s=u,_||x(e),{e:s,get c(){var n=[];return _&&[x(e=b(e,[t],r,e.name,5,n)),v(n,1)]}}}function xe(e){var t=Se(e,`string`);return typeof t==`symbol`?t:t+``}function Se(e,t){if(typeof e!=`object`||!e)return e;var n;if(typeof Symbol<`u`&&(n=e[Symbol.toPrimitive])!==void 0){var r=n.call(e,t||`default`);if(typeof r!=`object`)return r;throw TypeError(`@@toPrimitive must return a primitive value.`)}return(t===`string`?String:Number)(e)}function V(e,t,n){typeof t==`symbol`&&(t=(t=t.description)?`[`+t+`]`:``);try{Object.defineProperty(e,"name",{configurable:!0,value:n?n+` `+t:t})}catch{}return e}function Ce(e){if(Object(e)!==e)throw TypeError(`right-hand side of 'in' should be an object, got `+(e===null?`null`:typeof e));return e}var we=`// package.json, in the app's dependencies, next to @tinker/core:
"@tinker/http": "*"

// then, in the app's folder:
npm install`,Te=`// src/main.ts
import { bootstrap } from "@tinker/core";
import { HTTP_PROVIDERS } from "@tinker/http";
import { App } from "./app.ts";

bootstrap(App, { providers: HTTP_PROVIDERS });`,Ee=`import { Component } from "@tinker/core";
import { httpResource } from "@tinker/http";

interface Todo {
  readonly id: number;
  readonly title: string;
}

@Component({
  selector: "app-todos",
  template: \`
    @match todos.state() {
      @case "loading" { <p i18n>Loading the todos</p> }
      @case "failed" { <p i18n>The todos could not be loaded</p> }
      @default {
        <ul>
          @map todos.value(); let todo; track todo.id { <li i18n>{{ todo.title }}</li> }
        </ul>
      }
    }
    <button (click)="todos.reload()">Reload</button>
  \`,
})
export class TodosComponent {
  readonly todos = httpResource<readonly Todo[]>("/todos.json", { default: [] });
}`,De=`// public/todos.json: the file the app loads, served as it is
[
  { "id": 1, "title": "Write the chapter" },
  { "id": 2, "title": "Review it" }
]`,Oe=`import { Component, signal } from "@tinker/core";
import { httpResource } from "@tinker/http";

@Component({
  selector: "app-todo",
  template: \`
    <p i18n>{{ todo.value().title }} ({{ todo.state() }})</p>
    <button (click)="id.set(2)">Second</button>
  \`,
})
export class TodoComponent {
  readonly id = signal<number | undefined>(1);

  readonly todo = httpResource<{ readonly id: number; readonly title: string }>(
    () => {
      const current = this.id();
      return current === undefined
        ? undefined
        : \`/todo/\${current}.json\`;
    },
    { default: { id: 0, title: "none yet" } },
  );
}`,ke=`import { Component, signal } from "@tinker/core";
import { httpResource } from "@tinker/http";

@Component({ selector: "app-search", template: \`<p i18n>{{ found.value().length }} found</p>\` })
export class SearchComponent {
  readonly term = signal("chapter");

  readonly found = httpResource<readonly Todo[]>(
    () => ({ method: "QUERY", url: "/todos/search", body: { term: this.term() } }),
    { default: [], headers: { accept: "application/json" } },
  );
}`,Ae=`import { Component } from "@tinker/core";
import { httpPost, httpResource } from "@tinker/http";

readonly todos = httpResource<readonly Todo[]>(/* the todos resource from above */);

readonly add = httpPost<{ title: string }, Todo, readonly Todo[]>("/todos.json", {
  resource: this.todos,
  onSuccess: (current, made) => [...current, made],
});

// in the template: <button class="add" (click)="add.mutate({ title: 'New todo' })">Add</button>`,je=`import { bootstrap, provide } from "@tinker/core";
import { HTTP_INTERCEPTORS, HTTP_PROVIDERS, type HttpInterceptor } from "@tinker/http";
import { App } from "./app.ts";

const auth: HttpInterceptor = (request, next) =>
  next(request.clone({ headers: { ...request.headers, authorization: "Bearer demo-token" } }));

bootstrap(App, {
  providers: [...HTTP_PROVIDERS, provide(HTTP_INTERCEPTORS, { useValue: auth })],
});`,Me=`import { inject, Injectable } from "@tinker/core";
import { Left, Right, type Either } from "@tinker/functional";
import { HttpClient } from "@tinker/http";

/** The body as a list of todos, or why it is not one. */
const todoList = (body: unknown): Either<readonly Todo[], Error> =>
  Array.isArray(body) && body.every((item) => typeof item?.title === "string")
    ? Right.of(body)
    : Left.of(new Error("expected a list of todos"));

@Injectable({ providedIn: "root" })
export class TodoApi {
  private readonly http = inject(HttpClient);

  list(page: number) {
    return this.http.get("/todos.json", { params: { page }, parse: todoList });
  }

  add(title: string) {
    return this.http.post("/todos.json", { title }, { observe: "response" });
  }
}`,Ne=`import { inject, mutation, resource, signal } from "@tinker/core";

export class TodosPage {
  private readonly api = inject(TodoApi);
  readonly page = signal(1);

  // A loader that reads a signal sends again when the signal changes.
  readonly todos = resource(() => this.api.list(this.page()), { default: [] });
  readonly add = mutation((title: string) => this.api.add(title));
}`,Pe=`import { expect, test } from "vitest";
import { TestBed } from "@tinker/testing";
import { HttpTestingHarness, provideHttpTesting } from "@tinker/http/testing";

test("shows the todos, and posts a new one", async () => {
  const fixture = TestBed.providers(...provideHttpTesting())
    .component(TodosComponent)
    .build();
  const http = new HttpTestingHarness(fixture);

  await http.respond("/todos.json", [{ id: 1, title: "Milk" }]);
  expect(fixture.root.text()).toContain("Milk");

  // the Add button of the mutation above
  fixture.root.query("button.add").dispatchEvent("click");
  await http.respond({ method: "POST", body: { title: "New todo" } }, { id: 2, title: "New todo" });
  http.verify();
});`,Fe=`// Demo only: a fake server that answers /todo/3.json with a 404, since a static server cannot.
const demoTransport = (url: string, init: RequestInit): Promise<Response> =>
  url.endsWith("/todo/3.json")
    ? Promise.resolve(new Response("not here", { status: 404 }))
    : globalThis.fetch(url, init);

// The first provider of a token wins, so this transport replaces fetch.
bootstrap(App, {
  providers: [provide(HTTP_TRANSPORT, { useValue: demoTransport }), ...HTTP_PROVIDERS],
});`,H;(class{static{[H,B]=be(this,[e({selector:`tk-http-requests`,template:[{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}},{kind:`element`,name:`article`,children:[{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`Guides · Chapter 7`],expressions:[]}}],attributes:[{name:`class`,value:`eyebrow`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`h1`,children:[{kind:`text`,interpolation:{strings:[`Sending HTTP requests`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A request is sent to a server and its answer is shown on the page. The package for it
        gives a resource: a value that loads from a request, with its state and its error. The
        first section is the simplest use, a list loaded when the app starts.
      `],expressions:[]}}],attributes:[{name:`class`,value:`lede`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`The simplest use`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The HTTP package is a package of its own. A generated app does not list it, so add it to
        the app's dependencies, and install again. In this repository, do this in the app inside
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`examples/`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, as chapter 1 describes:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`addHttp`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        Give the package's default providers to the app when it starts. They send each request
        with the browser's fetch:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`main`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A component makes a resource with `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`httpResource`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. Its first argument is the URL,
        which it reads with a GET, and its options give the value to show before the first answer.
        The template shows the state of the resource, and the list of its value:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`todos`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The file `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`public/todos.json`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` is served as it is, so the list shows its two todos.
        The state of the resource goes from loading to fetched, and reload sends the request again.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`staticFile`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`A request that depends on a signal`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The first argument can be a function that returns the URL. It reads signals, and when one
        of them changes, the request is sent again. Returning `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`undefined`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` sends nothing, and keeps the value the resource had. Here
        the id is a signal, and the second button changes it, so the page loads the second todo:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`param`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Reading with a body: QUERY`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A resource is only for reading data, and its request must be idempotent. GET and QUERY
        are the usual verbs; another verb is the developer's call for a request that only reads,
        as a GraphQL POST, and a request that changes data is a mutation. A search whose criteria
        do not fit in the URL is a QUERY: the function returns a request, with the verb, the URL
        and the body, sent as JSON. A request can carry its own headers too, and the headers in
        the options are sent with every request. The demo's static server cannot answer a QUERY,
        so this one has no demo:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`query`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Failures`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A status that is not 2xx is a failure. It is an HttpError, which holds the whole response,
        with its status, headers and body, and the request that failed; its message names both,
        such as GET /todo/3.json: HTTP 404. A network failure is an ordinary error. A failed resource
        has the state failed, and its value keeps the last answer that succeeded. The demo below
        answers one of the requests with a 404, the way a server would, so the page shows the failed
        state while the last todo stays on the screen.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`demoTransport`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The same override is how a test runs without a server: the package's documentation shows a
        fake transport in its testing section.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Changing data with a mutation`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A write is a mutation, made with one function per verb: httpPost, httpPut, httpPatch and
        httpDelete. Its first argument is the URL, and its options name the resource the write
        changes. The result of the request is the answer of the server, and onSuccess says how the
        resource changes from it:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`mutation`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The mutation's outcome says what the last call did, and its pending count says how many
        calls are in flight. A mutation that succeeds leaves the resource in the state written. A
        server would answer the POST with the todo it created, so onSuccess adds that todo to the
        list. The demo's static server answers with the whole list instead, so its new row is blank.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Interceptors`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        An interceptor sees each request before it is sent, and each answer after it. A request
        never changes, so an interceptor that changes one passes a clone to the next step, as this
        one does to add a header to every request. The interceptors are given with the interceptor
        token, which takes several values:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`interceptor`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`A service: HttpClient`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        Code that is not a resource or a mutation, such as a service that talks to an API, sends
        with `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`HttpClient`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. It has one method per verb: get, delete, query, post, put
        and patch, and request for any other. The verbs that send a body take it after the URL.
        Each call gives a task: nothing is sent until it runs, and cancelling it stops the request.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`service`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        Without a check, the body is taken as the type the code names, and the server is trusted.
        The parse option checks it: it gets the body, and returns Right with the value, or Left
        with why the body is wrong, which makes the call fail. The value's type comes from it. The
        params option gives the query parameters, encoded for the URL. With observe set to
        response, a call gives the whole response, with its status and headers, such as the
        address of what a POST created.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A task is what a resource and a mutation take, so a component uses the service's methods
        as they are. A resource whose loader reads a signal sends again when the signal changes:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`serviceUse`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Testing requests`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The package has test helpers in its testing entry point. They replace the transport with
        one that keeps each request until the test answers it, so no request leaves the test, and
        the app's interceptors still run. The harness answers a request by its URL, or by its verb,
        URL, headers and body, and waits until the page shows the answer. Verify fails when a
        request was not answered:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`test`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The same harness works for a service: a test bed with no component gives the service, and
        the harness answers its requests. The package's documentation has the details, in its
        testing section, in `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`docs/http.md`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}}],attributes:[{name:`class`,value:`chapter`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
  `],expressions:[]}}],imports:[d]})],[]).c}addHttp=we;main=Te;todos=Ee;staticFile=De;param=Oe;query=ke;demoTransport=Fe;mutation=Ae;interceptor=je;service=Me;serviceUse=Ne;test=Pe;static{B()}});var U;function Ie(e,t,n,r,i,a){var o,s,c,l,u,d,f,p=Symbol.metadata||Symbol.for(`Symbol.metadata`),m=Object.defineProperty,h=Object.create,g=[h(null),h(null)],_=t.length;function v(t,n,r){return function(i,a){n&&(a=i,i=e);for(var o=0;o<t.length;o++)a=t[o].apply(i,r?[a]:[]);return r?a:i}}function y(e,t,n,r){if(typeof e!=`function`&&(r||e!==void 0))throw TypeError(t+` must `+(n||`be`)+` a function`+(r?``:` or undefined`));return e}function b(e,t,n,r,i,a,c,l,u,d,f){function p(e){if(!f(e))throw TypeError(`Attempted to access private element on non-instance`)}var h=[].concat(t[0]),_=t[3],b=!c,x=i===1,S=i===3,C=i===4,w=i===2;function T(t,n,r){return function(i,a){return n&&(a=i,i=e),r&&r(i),E[t].call(i,a)}}if(!b){var E={},D=[],O=S?`get`:C||x?`set`:`value`;if(u?(d||x?E={get:W(function(){return _(this)},r,`get`),set:function(e){t[4](this,e)}}:E[O]=_,d||W(E[O],r,w?``:O)):d||(E=Object.getOwnPropertyDescriptor(e,r)),!d&&!u){if((s=g[+l][r])&&(s^i)!==7)throw Error(`Decorating two elements with the same name (`+E[O].name+`) is not supported yet`);g[+l][r]=i<3?1:i}}for(var k=e,A=h.length-1;A>=0;A-=n?2:1){var j=y(h[A],`A decorator`,`be`,!0),M=n?h[A-1]:void 0,N={},P={kind:[`field`,`accessor`,`method`,`getter`,`setter`,`class`][i],name:r,metadata:o,addInitializer:function(e,t){if(e.v)throw TypeError(`attempted to call addInitializer after decoration was finished`);y(t,`An initializer`,`be`,!0),a.push(t)}.bind(null,N)};if(b)s=j.call(M,k,P),N.v=1,y(s,`class decorators`,`return`)&&(k=s);else if(P.static=l,P.private=u,s=P.access={has:u?f.bind():function(e){return r in e}},C||(s.get=u?w?function(e){return p(e),E.value}:T(`get`,0,p):function(e){return e[r]}),w||S||(s.set=u?T(`set`,0,p):function(e,t){e[r]=t}),k=j.call(M,x?{get:E.get,set:E.set}:E[O],P),N.v=1,x){if(typeof k==`object`&&k)(s=y(k.get,`accessor.get`))&&(E.get=s),(s=y(k.set,`accessor.set`))&&(E.set=s),(s=y(k.init,`accessor.init`))&&D.unshift(s);else if(k!==void 0)throw TypeError(`accessor decorators must return an object with get, set, or init properties or undefined`)}else y(k,(d?`field`:`method`)+` decorators`,`return`)&&(d?D.unshift(k):E[O]=k)}return i<2&&c.push(v(D,l,1),v(a,l,0)),d||b||(u?x?c.splice(-1,0,T(`get`,l),T(`set`,l)):c.push(w?E[O]:y.call.bind(E[O])):m(e,r,E)),k}function x(e){return m(e,p,{configurable:!0,enumerable:!0,value:o})}return a!==void 0&&(o=a[p]),o=h(o??null),u=[],d=function(e){e&&u.push(v(e))},f=function(t,r){for(var a=0;a<n.length;a++){var o=n[a],s=o[1],d=7&s;if((8&s)==t&&!d==r){var f=o[2],p=!!o[3],m=16&s;b(t?e:e.prototype,o,m,p?`#`+f:Le(f),d,d<2?[]:t?l||=[]:c||=[],u,!!t,p,r,t&&p?function(t){return ze(t)===e}:i)}}},f(8,0),f(0,0),f(8,1),f(0,1),d(c),d(l),s=u,_||x(e),{e:s,get c(){var n=[];return _&&[x(e=b(e,[t],r,e.name,5,n)),v(n,1)]}}}function Le(e){var t=Re(e,`string`);return typeof t==`symbol`?t:t+``}function Re(e,t){if(typeof e!=`object`||!e)return e;var n;if(typeof Symbol<`u`&&(n=e[Symbol.toPrimitive])!==void 0){var r=n.call(e,t||`default`);if(typeof r!=`object`)return r;throw TypeError(`@@toPrimitive must return a primitive value.`)}return(t===`string`?String:Number)(e)}function W(e,t,n){typeof t==`symbol`&&(t=(t=t.description)?`[`+t+`]`:``);try{Object.defineProperty(e,"name",{configurable:!0,value:n?n+` `+t:t})}catch{}return e}function ze(e){if(Object(e)!==e)throw TypeError(`right-hand side of 'in' should be an object, got `+(e===null?`null`:typeof e));return e}var Be=`// package.json, in the app's dependencies, next to @tinker/core:
"@tinker/functional": "*"

// then, in the app's folder:
npm install`,Ve=`import { Component, computed, signal } from "@tinker/core";
import {
  fromNullable,
  getOrElse,
  map,
  None,
  type Maybe,
} from "@tinker/functional";

const USERS = new Map<number, { readonly name: string }>([[1, { name: "Ada" }]]);

@Component({
  selector: "app-lookup",
  template: \`
    @match found() {
      @case some(name) { <p i18n>Hello, {{ name }}</p> }
      @case none { <p i18n>Who is that?</p> }
    }
    <p i18n>Greeting: {{ greeting() }}</p>
    <button (click)="lookup(1)">Look up 1</button>
    <button (click)="lookup(2)">Look up 2</button>
  \`,
})
export class LookupComponent {
  readonly found = signal<Maybe<string>>(None.of());

  // getOrElse reads a Maybe, with a fallback for the case of none.
  readonly greeting = computed(() =>
    getOrElse(map(this.found(), (name) => \`Hi \${name}\`), "nobody"),
  );

  lookup(id: number): void {
    // fromNullable turns a value that may be undefined into a Maybe.
    this.found.set(map(fromNullable(USERS.get(id)), (user) => user.name));
  }
}`,He=`import { Left, Right, type Either } from "@tinker/functional";

export const parseId = (text: string): Either<number, string> =>
  /^\\d+$/.test(text) ? Right.of(Number(text)) : Left.of("not a number");`,Ue=`@match parsed() {
  @case ok(id) { <p>Id {{ id }}</p> }
  @case error(why) { <p>Error: {{ why }}</p> }
}`,We=`import { flatMap, Left, mapLeft, match, Right } from "@tinker/functional";

readonly parsed = signal<Either<number, string>>(Right.of(0));

// flatMap runs its step only on a Right; a Left passes through unchanged.
parse(text: string): void {
  this.parsed.set(
    flatMap(parseId(text), (id) => (id > 0 ? Right.of(id) : Left.of("must be positive"))),
  );
}

// match reads both cases in code, and mapLeft changes the error before it is read.
readonly problem = computed(() =>
  match(mapLeft(this.parsed(), (why) => \`input: \${why}\`), {
    Left: (why) => why,
    Right: () => "none",
  }),
);`,Ge=`import { computed, signal } from "@tinker/core";
import { flow, pipe } from "@tinker/functional";

const trim = (text: string): string => text.trim();
const shout = (text: string): string => \`\${text.toUpperCase()}!\`;
const shoutTrimmed = flow(trim, shout);

export class TextComponent {
  readonly raw = signal("  ada  ");
  // pipe passes the value through each function, from left to right.
  readonly piped = computed(() => pipe(this.raw(), trim, shout));
  // flow builds the same chain as a function, which can be reused.
  readonly flowed = computed(() => shoutTrimmed(this.raw()));
}`,G;(class{static{[G,U]=Ie(this,[e({selector:`tk-maybe-and-either`,template:[{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}},{kind:`element`,name:`article`,children:[{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`Guides · Chapter 10`],expressions:[]}}],attributes:[{name:`class`,value:`eyebrow`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`h1`,children:[{kind:`text`,interpolation:{strings:[`Values that may be missing or fail`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A lookup may find nothing, and an operation may fail. The functional package gives each
        case a type, so the code must say what happens in each one. Maybe is for a value that may be
        missing, and Either is for a value that may be an error. The first section is the simplest
        use: a lookup shown in a match block.
      `],expressions:[]}}],attributes:[{name:`class`,value:`lede`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`The simplest use`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The functional package is a package of its own. A generated app does not list it, so add it
        to the app's dependencies, and install again. In this repository, do this in the app inside
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`examples/`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, as chapter 1 describes:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`addFunctional`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A lookup that may find nothing returns a Maybe. It is a Some holding the value, or a None.
        The template shows each case with a pattern: some binds the value, and none matches the
        absence. Here the component looks a user up, and the page shows the name, or a question:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`lookup`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The greeting is read in code with `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`getOrElse`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, which gives the value of a Maybe,
        or the fallback when it is a None. `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`map`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` changes the value inside a Maybe without
        opening it, so a None stays a None.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`An operation that may fail`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        An Either is a Right holding the success, or a Left holding the error. A function that may
        fail returns one, rather than throwing. The template matches the two cases with the patterns
        ok and error:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`either`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`eitherTemplate`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Steps on the success path`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`flatMap`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` runs its step only on a Right, and passes a Left through unchanged. So a
        chain of steps reads as the success path, and the first failure ends it. `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`mapLeft`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        changes the error, and `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`match`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` reads a value in code, with a function for each case:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`chain`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The package reads a Maybe or an Either only with `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`match`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, or with `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`use`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        for effects, so every case is handled. The template's patterns read them in the same way.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Composing functions`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`pipe`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` passes a value through functions, from left to right, and returns the last
        result. `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`flow`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` builds the same chain as a function, which can be named and reused:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`compose`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        Both give the same result for the same input. Use pipe for a one-off chain, and flow when the
        chain is used more than once.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Where the rest is`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The package also has optics, which read and write one part of a value without changing the
        rest. Its README describes them, with the laws they follow. Tasks and streams, which deliver
        values later, are in the next chapter.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}}],attributes:[{name:`class`,value:`chapter`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
  `],expressions:[]}}],imports:[d]})],[]).c}addFunctional=Be;lookup=Ve;either=He;eitherTemplate=Ue;chain=We;compose=Ge;static{U()}});var K;function Ke(e,t,n,r,i,a){var o,s,c,l,u,d,f,p=Symbol.metadata||Symbol.for(`Symbol.metadata`),m=Object.defineProperty,h=Object.create,g=[h(null),h(null)],_=t.length;function v(t,n,r){return function(i,a){n&&(a=i,i=e);for(var o=0;o<t.length;o++)a=t[o].apply(i,r?[a]:[]);return r?a:i}}function y(e,t,n,r){if(typeof e!=`function`&&(r||e!==void 0))throw TypeError(t+` must `+(n||`be`)+` a function`+(r?``:` or undefined`));return e}function b(e,t,n,r,i,a,c,l,u,d,f){function p(e){if(!f(e))throw TypeError(`Attempted to access private element on non-instance`)}var h=[].concat(t[0]),_=t[3],b=!c,x=i===1,S=i===3,C=i===4,w=i===2;function T(t,n,r){return function(i,a){return n&&(a=i,i=e),r&&r(i),E[t].call(i,a)}}if(!b){var E={},D=[],O=S?`get`:C||x?`set`:`value`;if(u?(d||x?E={get:q(function(){return _(this)},r,`get`),set:function(e){t[4](this,e)}}:E[O]=_,d||q(E[O],r,w?``:O)):d||(E=Object.getOwnPropertyDescriptor(e,r)),!d&&!u){if((s=g[+l][r])&&(s^i)!==7)throw Error(`Decorating two elements with the same name (`+E[O].name+`) is not supported yet`);g[+l][r]=i<3?1:i}}for(var k=e,A=h.length-1;A>=0;A-=n?2:1){var j=y(h[A],`A decorator`,`be`,!0),M=n?h[A-1]:void 0,N={},P={kind:[`field`,`accessor`,`method`,`getter`,`setter`,`class`][i],name:r,metadata:o,addInitializer:function(e,t){if(e.v)throw TypeError(`attempted to call addInitializer after decoration was finished`);y(t,`An initializer`,`be`,!0),a.push(t)}.bind(null,N)};if(b)s=j.call(M,k,P),N.v=1,y(s,`class decorators`,`return`)&&(k=s);else if(P.static=l,P.private=u,s=P.access={has:u?f.bind():function(e){return r in e}},C||(s.get=u?w?function(e){return p(e),E.value}:T(`get`,0,p):function(e){return e[r]}),w||S||(s.set=u?T(`set`,0,p):function(e,t){e[r]=t}),k=j.call(M,x?{get:E.get,set:E.set}:E[O],P),N.v=1,x){if(typeof k==`object`&&k)(s=y(k.get,`accessor.get`))&&(E.get=s),(s=y(k.set,`accessor.set`))&&(E.set=s),(s=y(k.init,`accessor.init`))&&D.unshift(s);else if(k!==void 0)throw TypeError(`accessor decorators must return an object with get, set, or init properties or undefined`)}else y(k,(d?`field`:`method`)+` decorators`,`return`)&&(d?D.unshift(k):E[O]=k)}return i<2&&c.push(v(D,l,1),v(a,l,0)),d||b||(u?x?c.splice(-1,0,T(`get`,l),T(`set`,l)):c.push(w?E[O]:y.call.bind(E[O])):m(e,r,E)),k}function x(e){return m(e,p,{configurable:!0,enumerable:!0,value:o})}return a!==void 0&&(o=a[p]),o=h(o??null),u=[],d=function(e){e&&u.push(v(e))},f=function(t,r){for(var a=0;a<n.length;a++){var o=n[a],s=o[1],d=7&s;if((8&s)==t&&!d==r){var f=o[2],p=!!o[3],m=16&s;b(t?e:e.prototype,o,m,p?`#`+f:qe(f),d,d<2?[]:t?l||=[]:c||=[],u,!!t,p,r,t&&p?function(t){return Ye(t)===e}:i)}}},f(8,0),f(0,0),f(8,1),f(0,1),d(c),d(l),s=u,_||x(e),{e:s,get c(){var n=[];return _&&[x(e=b(e,[t],r,e.name,5,n)),v(n,1)]}}}function qe(e){var t=Je(e,`string`);return typeof t==`symbol`?t:t+``}function Je(e,t){if(typeof e!=`object`||!e)return e;var n;if(typeof Symbol<`u`&&(n=e[Symbol.toPrimitive])!==void 0){var r=n.call(e,t||`default`);if(typeof r!=`object`)return r;throw TypeError(`@@toPrimitive must return a primitive value.`)}return(t===`string`?String:Number)(e)}function q(e,t,n){typeof t==`symbol`&&(t=(t=t.description)?`[`+t+`]`:``);try{Object.defineProperty(e,"name",{configurable:!0,value:n?n+` `+t:t})}catch{}return e}function Ye(e){if(Object(e)!==e)throw TypeError(`right-hand side of 'in' should be an object, got `+(e===null?`null`:typeof e));return e}var Xe=`import { Component, computed, signal } from "@tinker/core";

@Component({
  selector: "app-counter",
  template: \`
    <p i18n>{{ count() }} ({{ parity() }})</p>
    <button (click)="increment()">Add one</button>
  \`,
})
export class CounterComponent {
  readonly count = signal(0);
  readonly parity = computed(() => (this.count() % 2 === 0 ? "even" : "odd"));

  increment(): void {
    this.count.update((count) => count + 1);
  }
}`,Ze=`const level = signal(0);

level.set(5);                        // a new value
level.update((n) => n + 1);          // a new value from the current one
const readOnly = level.asReadonly(); // a view that cannot be written`,Qe=`// The second argument says when two values are the same: here, when they round alike.
const level = signal(0, (a, b) => Math.round(a) === Math.round(b));

level.set(0.4); // the same as 0, so nothing changes
level.set(2);   // different, so everything that reads level is told`,$e=`// A list is a value: change it by giving a new one.
this.items.update((items) => [...items, item]); // yes: a new array
this.items().push(item);                        // no: the signal does not know`,et=`import { Component, computed, Effect, type EffectContext, signal } from "@tinker/core";

@Component({ selector: "app-counter", template: "<p>{{ count() }}</p>" })
export class CounterComponent {
  readonly count = signal(0);

  // Runs once, then again each time the signal it reads changes.
  @Effect() logCount({ onCleanup }: EffectContext): void {
    const value = this.count();
    console.info("effect saw", value);
    onCleanup(() => console.info("cleanup for", value));
  }
}`,tt=`import { Component, resource } from "@tinker/core";

interface Todo {
  readonly id: number;
  readonly title: string;
}

@Component({
  selector: "app-todos",
  template: \`
    @match todos.state() {
      @case "loading" { <p i18n>Loading the todos</p> }
      @case "failed" { <p i18n>The todos could not be loaded</p> }
      @default {
        <ul>
          @map todos.value(); let todo; track todo.id { <li i18n>{{ todo.title }}</li> }
        </ul>
      }
    }
    <button (click)="todos.reload()">Reload</button>
  \`,
})
export class TodosComponent {
  readonly todos = resource<readonly Todo[]>(
    (abortSignal) => fetch("/todos.json", { signal: abortSignal }).then((r) => r.json()),
    { default: [] },
  );
}`,nt=`import { Component, resource, signal } from "@tinker/core";

@Component({
  selector: "app-todo",
  template: \`
    <p i18n>{{ todo.value().title }} ({{ todo.state() }})</p>
    <button (click)="id.set(2)">Second</button>
  \`,
})
export class TodoComponent {
  readonly id = signal(1);

  // The first function reads the signals: its params say what to load.
  readonly todo = resource<Todo, Error, { readonly id: number }>(
    () => ({ params: { id: this.id() } }),
    ({ params, abortSignal }) =>
      fetch(\`/todo/\${params.id}.json\`, { signal: abortSignal }).then((r) => r.json()),
    { default: { id: 0, title: "none yet" } },
  );
}`,rt=`// The loader returns undefined when there is nothing to load yet: the value is kept.
readonly todo = resource<Todo>(
  (abortSignal) => {
    const id = this.pick();
    return id === undefined
      ? undefined
      : fetch(\`/todo/\${id}.json\`, { signal: abortSignal }).then((r) => r.json());
  },
  { default: { id: 0, title: "nothing picked" } },
);`,it=`// lazy: true starts in the idle state, and loads only when reload() is called.
readonly items = resource<readonly string[]>(
  () => Promise.resolve(["a", "b", "c"]),
  { default: [], lazy: true },
);`,at=`// set() gives the resource a value by hand: its state becomes written.
this.todos.set([{ id: 9, title: "Set by hand" }]);`,ot=`import { Component, mutation, resource } from "@tinker/core";

readonly todos = resource<readonly Todo[]>(/* the todos resource from above */);

// The mutator makes the write; onSuccess says how the list changes from its result.
readonly save = mutation(
  (title: string) => Promise.resolve({ id: 3, title }),
  {
    resource: this.todos,
    onSuccess: (current, created: Todo) => [...current, created],
  },
);

// in the template: <button (click)="save.mutate('New todo')">Save</button>`,st=`<p>State: {{ todos.state() }}, sourced: {{ todos.sourced() }}</p>
<p>Save: {{ save.outcome() }}, pending {{ save.pending() }}</p>`,J;(class{static{[J,K]=Ke(this,[e({selector:`tk-signals-and-resources`,template:[{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}},{kind:`element`,name:`article`,children:[{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`Guides · Chapter 6`],expressions:[]}}],attributes:[{name:`class`,value:`eyebrow`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`h1`,children:[{kind:`text`,interpolation:{strings:[`Signals and resources`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A signal is a value that tells the page when it changes. A resource is a value loaded from
        somewhere, with its state and its error. Both are read the same way, by calling them. The
        first section is the simplest use: a counter that the template reads.
      `],expressions:[]}}],attributes:[{name:`class`,value:`lede`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`The simplest use`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A signal holds a value. A computed value is derived from signals and updates when they
        change. The template reads either by calling it, and the page updates when the value
        changes. A method changes a signal with `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`update`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, which gives the current value
        to a function and takes its result:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`counter`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Writing a signal`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`set`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` gives a new value, and `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`update`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` gives one computed from the
        current value. A read-only view of a signal, from `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`asReadonly`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, can be handed to
        code that must not write it:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`writes`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A signal compares the new value with the current one. When they are equal, nothing happens,
        and nothing that reads the signal runs again. The comparison is the usual one unless the
        signal is given its own, as its second argument:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`equality`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        Lists and objects are values too. A change is a new array or object, given to the signal.
        Changing the array in place does not tell the signal anything, so the page does not update.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`listUpdate`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Effects`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        An effect is a method with the Effect decorator. It runs once, and again each time a signal
        it reads changes. Its context has `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`onCleanup`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, a function that runs before the
        next run, and when the component is destroyed. Here the effect logs the count, and the
        cleanup logs the value it logged last:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`effect`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Loading data with a resource`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A resource runs a loader and keeps its result as a value. Its state says what happened:
        idle, loading, fetched, failed, or written. Its `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`value`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` is the default until the
        first answer, and then the last answer that succeeded. Its `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`error`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` is the last
        failure. A failure does not throw: it changes the state, and the value stays. The loader
        takes an abort signal, which the resource uses to cancel a load that a newer one replaces.
        The simplest resource loads a list once, when it is made:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`simpleResource`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The file `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`public/todos.json`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` is served as it is, so the list shows its two
        todos. The state goes from loading to fetched. Reload runs the loader again.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`A load that depends on signals`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        When the load depends on a signal, the first function given to the resource says what to
        load, as params. A change to the signal starts a new load, and the loader gets the params.
        Here changing the id loads the second todo:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`triggerResource`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A load can also wait. When the function that gives the request returns undefined, nothing is
        loaded, the state is idle, and the value is kept. Here nothing is loaded until a todo is
        picked:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`skipResource`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Lazy resources`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A resource with the lazy option starts idle, and loads only when reload is called. It is
        the right choice for data the page needs after a user action:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`lazyResource`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Writing a resource by hand`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`set`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` gives a resource a value without loading it. Its state becomes written, and
        a load that is running is cancelled, so an older answer cannot replace the value:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`writeResource`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Changing data with a mutation`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A mutation is a write to a server: a call that changes data, rather than one that reads it.
        Its mutator makes the request. Calling `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`mutate`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` starts one, and does not wait for
        it. When the write succeeds, the resource it names is updated from the result: here the
        created todo is added to the list. A failed write leaves the resource alone:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`mutation`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The mutation's outcome says what the last call to finish did, and its pending count says how
        many calls are in flight. The template can show both:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`showState`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Keeping the page in step`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        Read a resource's state in the template with a match block, as the list above does, so the
        page shows loading, failure and the data in turn. A failed load keeps the data it had, so a
        failure that comes after a success does not empty the page.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}}],attributes:[{name:`class`,value:`chapter`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
  `],expressions:[]}}],imports:[d]})],[]).c}counter=Xe;writes=Ze;equality=Qe;listUpdate=$e;effect=et;simpleResource=tt;triggerResource=nt;skipResource=rt;lazyResource=it;writeResource=at;mutation=ot;showState=st;static{K()}});var Y;function ct(e,t,n,r,i,a){var o,s,c,l,u,d,f,p=Symbol.metadata||Symbol.for(`Symbol.metadata`),m=Object.defineProperty,h=Object.create,g=[h(null),h(null)],_=t.length;function v(t,n,r){return function(i,a){n&&(a=i,i=e);for(var o=0;o<t.length;o++)a=t[o].apply(i,r?[a]:[]);return r?a:i}}function y(e,t,n,r){if(typeof e!=`function`&&(r||e!==void 0))throw TypeError(t+` must `+(n||`be`)+` a function`+(r?``:` or undefined`));return e}function b(e,t,n,r,i,a,c,l,u,d,f){function p(e){if(!f(e))throw TypeError(`Attempted to access private element on non-instance`)}var h=[].concat(t[0]),_=t[3],b=!c,x=i===1,S=i===3,C=i===4,w=i===2;function T(t,n,r){return function(i,a){return n&&(a=i,i=e),r&&r(i),E[t].call(i,a)}}if(!b){var E={},D=[],O=S?`get`:C||x?`set`:`value`;if(u?(d||x?E={get:X(function(){return _(this)},r,`get`),set:function(e){t[4](this,e)}}:E[O]=_,d||X(E[O],r,w?``:O)):d||(E=Object.getOwnPropertyDescriptor(e,r)),!d&&!u){if((s=g[+l][r])&&(s^i)!==7)throw Error(`Decorating two elements with the same name (`+E[O].name+`) is not supported yet`);g[+l][r]=i<3?1:i}}for(var k=e,A=h.length-1;A>=0;A-=n?2:1){var j=y(h[A],`A decorator`,`be`,!0),M=n?h[A-1]:void 0,N={},P={kind:[`field`,`accessor`,`method`,`getter`,`setter`,`class`][i],name:r,metadata:o,addInitializer:function(e,t){if(e.v)throw TypeError(`attempted to call addInitializer after decoration was finished`);y(t,`An initializer`,`be`,!0),a.push(t)}.bind(null,N)};if(b)s=j.call(M,k,P),N.v=1,y(s,`class decorators`,`return`)&&(k=s);else if(P.static=l,P.private=u,s=P.access={has:u?f.bind():function(e){return r in e}},C||(s.get=u?w?function(e){return p(e),E.value}:T(`get`,0,p):function(e){return e[r]}),w||S||(s.set=u?T(`set`,0,p):function(e,t){e[r]=t}),k=j.call(M,x?{get:E.get,set:E.set}:E[O],P),N.v=1,x){if(typeof k==`object`&&k)(s=y(k.get,`accessor.get`))&&(E.get=s),(s=y(k.set,`accessor.set`))&&(E.set=s),(s=y(k.init,`accessor.init`))&&D.unshift(s);else if(k!==void 0)throw TypeError(`accessor decorators must return an object with get, set, or init properties or undefined`)}else y(k,(d?`field`:`method`)+` decorators`,`return`)&&(d?D.unshift(k):E[O]=k)}return i<2&&c.push(v(D,l,1),v(a,l,0)),d||b||(u?x?c.splice(-1,0,T(`get`,l),T(`set`,l)):c.push(w?E[O]:y.call.bind(E[O])):m(e,r,E)),k}function x(e){return m(e,p,{configurable:!0,enumerable:!0,value:o})}return a!==void 0&&(o=a[p]),o=h(o??null),u=[],d=function(e){e&&u.push(v(e))},f=function(t,r){for(var a=0;a<n.length;a++){var o=n[a],s=o[1],d=7&s;if((8&s)==t&&!d==r){var f=o[2],p=!!o[3],m=16&s;b(t?e:e.prototype,o,m,p?`#`+f:lt(f),d,d<2?[]:t?l||=[]:c||=[],u,!!t,p,r,t&&p?function(t){return dt(t)===e}:i)}}},f(8,0),f(0,0),f(8,1),f(0,1),d(c),d(l),s=u,_||x(e),{e:s,get c(){var n=[];return _&&[x(e=b(e,[t],r,e.name,5,n)),v(n,1)]}}}function lt(e){var t=ut(e,`string`);return typeof t==`symbol`?t:t+``}function ut(e,t){if(typeof e!=`object`||!e)return e;var n;if(typeof Symbol<`u`&&(n=e[Symbol.toPrimitive])!==void 0){var r=n.call(e,t||`default`);if(typeof r!=`object`)return r;throw TypeError(`@@toPrimitive must return a primitive value.`)}return(t===`string`?String:Number)(e)}function X(e,t,n){typeof t==`symbol`&&(t=(t=t.description)?`[`+t+`]`:``);try{Object.defineProperty(e,"name",{configurable:!0,value:n?n+` `+t:t})}catch{}return e}function dt(e){if(Object(e)!==e)throw TypeError(`right-hand side of 'in' should be an object, got `+(e===null?`null`:typeof e));return e}var ft=`import { Component, signal } from "@tinker/core";
import { type Cancel, delay, flatMap, fromPromise, run } from "@tinker/functional";

interface Todo {
  readonly id: number;
  readonly title: string;
}

@Component({
  selector: "app-loader",
  template: \`
    <p i18n>{{ status() }}</p>
    <button (click)="load()">Load</button>
    <button (click)="cancel()">Cancel</button>
  \`,
})
export class LoaderComponent {
  readonly status = signal("idle");
  private stop: Cancel | undefined;

  load(): void {
    this.cancel();
    this.status.set("loading");
    // run starts the task, and returns the function that cancels it.
    this.stop = run(
      flatMap(delay(400), () =>
        flatMap(fromPromise((signal) => fetch("/todos.json", { signal })), (response) =>
          fromPromise(() => response.json() as Promise<readonly Todo[]>),
        ),
      ),
      {
        next: (todos) => this.status.set(\`\${todos.length} todos\`),
        error: (failure) => this.status.set(\`failed: \${failure.message}\`),
      },
    );
  }

  cancel(): void {
    if (this.stop !== undefined) {
      this.stop();
      this.stop = undefined;
      this.status.set("cancelled");
    }
  }
}`,pt=`// Each step returns a task. flatMap runs the next task when the first one succeeds.
const todos = flatMap(
  fromPromise((signal) => fetch("/todos.json", { signal })),
  (response) => fromPromise(() => response.json() as Promise<readonly Todo[]>),
);

run(todos, {
  next: (list) => this.todos.set(list),
  error: (failure) => this.status.set(\`failed: \${failure.message}\`),
});`,mt=`import { Injectable, signal } from "@tinker/core";
import { Emitter, run, type Cancel } from "@tinker/functional";

@Injectable({ providedIn: "root" })
export class SelectionService {
  // The owner of the values: only this service emits.
  private readonly picked = Emitter.create<number>();
  readonly current = signal<number | undefined>(undefined);

  // Any part of the app that subscribes to the stream gets each value.
  private readonly stop: Cancel = run(this.picked.stream, {
    next: (id) => this.current.set(id),
  });

  pick(id: number): void {
    this.picked.emit(id);
  }

  onDestroy(): void {
    this.stop();
  }
}`,ht=`import { Component, signal } from "@tinker/core";
import {
  delay,
  Emitter,
  flatMap,
  match,
  run,
  Superseded,
  succeed,
  switchMap,
} from "@tinker/functional";

@Component({
  selector: "app-search",
  template: \`
    <p i18n>Last: {{ last() }}</p>
    <p i18n>Superseded: {{ superseded() }}</p>
  \`,
})
export class SearchComponent {
  private readonly queries = Emitter.create<string>();
  readonly last = signal("none");
  readonly superseded = signal(0);

  // Each new query cancels the search still running for the previous one.
  private readonly stop = run(
    switchMap(this.queries.stream, (query) =>
      flatMap(delay(300), () => succeed(\`results for \${query}\`)),
    ),
    {
      next: (item) =>
        match(item.outcome, {
          Right: (text) => this.last.set(text),
          Left: (why) => {
            if (why instanceof Superseded) {
              this.superseded.update((count) => count + 1);
            }
          },
        }),
    },
  );

  type(query: string): void {
    this.queries.emit(query);
  }
}`,Z;(class{static{[Z,Y]=ct(this,[e({selector:`tk-tasks-and-streams`,template:[{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}},{kind:`element`,name:`article`,children:[{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`Guides · Chapter 11`],expressions:[]}}],attributes:[{name:`class`,value:`eyebrow`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`h1`,children:[{kind:`text`,interpolation:{strings:[`Tasks, streams and emitters`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A task is a value that arrives later: it succeeds once, or fails, and it can be cancelled
        before it finishes. A stream delivers many values over time. An emitter is the owner of a
        stream: it emits values, and hands out the stream to be subscribed to. The first section is
        the simplest use: a task that loads data, which the user can cancel.
      `],expressions:[]}}],attributes:[{name:`class`,value:`lede`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`The simplest use`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A task does nothing until it is run. `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`run`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` starts it, and gives the handlers for
        the success and the failure. It returns a function that cancels the task, which stops a request
        still in flight. Here a Load button starts the task, and a Cancel button stops it:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`loader`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A task that has not finished when it is cancelled reports nothing, so the page keeps the
        status the cancel set. A load that finished before the cancel shows its result.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Chaining tasks`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`flatMap`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` runs the next task when the first one succeeds, and a failure stops the
        chain. Each step returns a task, so a request and the reading of its body read as one
        sequence:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`chain`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Sharing values with an emitter`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        An emitter is the owner's side of a stream. The owner calls `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`emit`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, and hands out
        only the `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`stream`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, so nothing else can emit into it. A service can own an emitter, and
        keep the latest value in a signal, so every component that reads the signal sees the value:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`emitter`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The stream of the service is subscribed to once, when the service is made. The subscription is
        cancelled in the service's cleanup method, when its injector is destroyed.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Switching to the newest request`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`switchMap`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` runs a task for each value of a stream. When a new value arrives while
        a task is still running, the old task is cancelled. Each result says which value it belongs
        to, and whether it was superseded, so the component can count the requests it dropped:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`switch`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        Typing "a" and then "ab" quickly gives one result, for "ab": the search for "a" is superseded
        before it finishes. This is the pattern for a search box, where only the latest query counts.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

    `],expressions:[]}}],attributes:[{name:`class`,value:`chapter`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
  `],expressions:[]}}],imports:[d]})],[]).c}loader=ft;chain=pt;emitter=mt;switch=ht;static{Y()}});var gt;function _t(e,t,n,r,i,a){var o,s,c,l,u,d,f,p=Symbol.metadata||Symbol.for(`Symbol.metadata`),m=Object.defineProperty,h=Object.create,g=[h(null),h(null)],_=t.length;function v(t,n,r){return function(i,a){n&&(a=i,i=e);for(var o=0;o<t.length;o++)a=t[o].apply(i,r?[a]:[]);return r?a:i}}function y(e,t,n,r){if(typeof e!=`function`&&(r||e!==void 0))throw TypeError(t+` must `+(n||`be`)+` a function`+(r?``:` or undefined`));return e}function b(e,t,n,r,i,a,c,l,u,d,f){function p(e){if(!f(e))throw TypeError(`Attempted to access private element on non-instance`)}var h=[].concat(t[0]),_=t[3],b=!c,x=i===1,S=i===3,C=i===4,w=i===2;function T(t,n,r){return function(i,a){return n&&(a=i,i=e),r&&r(i),E[t].call(i,a)}}if(!b){var E={},D=[],O=S?`get`:C||x?`set`:`value`;if(u?(d||x?E={get:bt(function(){return _(this)},r,`get`),set:function(e){t[4](this,e)}}:E[O]=_,d||bt(E[O],r,w?``:O)):d||(E=Object.getOwnPropertyDescriptor(e,r)),!d&&!u){if((s=g[+l][r])&&(s^i)!==7)throw Error(`Decorating two elements with the same name (`+E[O].name+`) is not supported yet`);g[+l][r]=i<3?1:i}}for(var k=e,A=h.length-1;A>=0;A-=n?2:1){var j=y(h[A],`A decorator`,`be`,!0),M=n?h[A-1]:void 0,N={},P={kind:[`field`,`accessor`,`method`,`getter`,`setter`,`class`][i],name:r,metadata:o,addInitializer:function(e,t){if(e.v)throw TypeError(`attempted to call addInitializer after decoration was finished`);y(t,`An initializer`,`be`,!0),a.push(t)}.bind(null,N)};if(b)s=j.call(M,k,P),N.v=1,y(s,`class decorators`,`return`)&&(k=s);else if(P.static=l,P.private=u,s=P.access={has:u?f.bind():function(e){return r in e}},C||(s.get=u?w?function(e){return p(e),E.value}:T(`get`,0,p):function(e){return e[r]}),w||S||(s.set=u?T(`set`,0,p):function(e,t){e[r]=t}),k=j.call(M,x?{get:E.get,set:E.set}:E[O],P),N.v=1,x){if(typeof k==`object`&&k)(s=y(k.get,`accessor.get`))&&(E.get=s),(s=y(k.set,`accessor.set`))&&(E.set=s),(s=y(k.init,`accessor.init`))&&D.unshift(s);else if(k!==void 0)throw TypeError(`accessor decorators must return an object with get, set, or init properties or undefined`)}else y(k,(d?`field`:`method`)+` decorators`,`return`)&&(d?D.unshift(k):E[O]=k)}return i<2&&c.push(v(D,l,1),v(a,l,0)),d||b||(u?x?c.splice(-1,0,T(`get`,l),T(`set`,l)):c.push(w?E[O]:y.call.bind(E[O])):m(e,r,E)),k}function x(e){return m(e,p,{configurable:!0,enumerable:!0,value:o})}return a!==void 0&&(o=a[p]),o=h(o??null),u=[],d=function(e){e&&u.push(v(e))},f=function(t,r){for(var a=0;a<n.length;a++){var o=n[a],s=o[1],d=7&s;if((8&s)==t&&!d==r){var f=o[2],p=!!o[3],m=16&s;b(t?e:e.prototype,o,m,p?`#`+f:vt(f),d,d<2?[]:t?l||=[]:c||=[],u,!!t,p,r,t&&p?function(t){return xt(t)===e}:i)}}},f(8,0),f(0,0),f(8,1),f(0,1),d(c),d(l),s=u,_||x(e),{e:s,get c(){var n=[];return _&&[x(e=b(e,[t],r,e.name,5,n)),v(n,1)]}}}function vt(e){var t=yt(e,`string`);return typeof t==`symbol`?t:t+``}function yt(e,t){if(typeof e!=`object`||!e)return e;var n;if(typeof Symbol<`u`&&(n=e[Symbol.toPrimitive])!==void 0){var r=n.call(e,t||`default`);if(typeof r!=`object`)return r;throw TypeError(`@@toPrimitive must return a primitive value.`)}return(t===`string`?String:Number)(e)}function bt(e,t,n){typeof t==`symbol`&&(t=(t=t.description)?`[`+t+`]`:``);try{Object.defineProperty(e,"name",{configurable:!0,value:n?n+` `+t:t})}catch{}return e}function xt(e){if(Object(e)!==e)throw TypeError(`right-hand side of 'in' should be an object, got `+(e===null?`null`:typeof e));return e}var St=`import { Component, input, signal } from "@tinker/core";

@Component({
  selector: "tk-greeting",
  template: \`<p i18n>Hello, {{ name() }}!</p><button (click)="greet()">Greet</button><p i18n>{{ greeted() }}</p>\`,
})
export class GreetingComponent {
  readonly name = input<string>();
  readonly greeted = signal("");

  greet(): void {
    this.greeted.set(\`Greeted \${this.name()}\`);
  }
}`,Ct=`import { expect, test } from "vitest";
import { TestBed } from "@tinker/testing";
import { GreetingComponent } from "./greeting.ts";

test("greets the name it is given", () => {
  const fixture = TestBed.inputs({ name: "Ada" }).component(GreetingComponent).build();
  expect(fixture.root.text()).toContain("Hello, Ada!");
  fixture.root.query("button").dispatchEvent("click");
  expect(fixture.root.text()).toContain("Greeted Ada");
  fixture.destroy();
});`,wt=`import { expect, test } from "vitest";
import { provide } from "@tinker/core";
import { TestBed } from "@tinker/testing";
import { API_URL } from "../config.ts";
import { StatusComponent } from "./status.ts";

test("shows the address the test gives", () => {
  const fixture = TestBed
    .providers(provide(API_URL, { useValue: "https://test.example" }))
    .component(StatusComponent)
    .build();
  expect(fixture.root.text()).toContain("https://test.example");
  fixture.destroy();
});`,Tt=`import { expect, test, vi } from "vitest";
import { MockComponentBuilder, TestBed } from "@tinker/testing";

// Panel holds Gauge as a child. In the test, Gauge is replaced by a mock whose show is a spy.
test("the parent calls the child, and the call reaches the mock", () => {
  const show = vi.fn();
  const mock = MockComponentBuilder.of(Gauge).methods({ show }).build();
  const fixture = TestBed.override(Gauge, mock).component(Panel).build();
  fixture.root.query("button").dispatchEvent("click");
  expect(show).toHaveBeenCalledWith(3);
  fixture.destroy();
});`,Et=`import { expect, test } from "vitest";
import { provide } from "@tinker/core";
import { fakeResource, TestBed } from "@tinker/testing";
import { USERS } from "./users-token.ts";
import { UsersComponent } from "./users.ts";

test("shows the users once the test settles the load", async () => {
  const users = fakeResource<readonly string[]>({ default: [], autoLoad: false });
  const fixture = TestBed
    .providers(provide(USERS, { useValue: users }))
    .component(UsersComponent)
    .build();
  expect(fixture.root.text()).toContain("0 users");
  users.triggerAndResolve(["Ada", "Ben"]);
  await fixture.whenStable();
  expect(fixture.root.text()).toContain("2 users");
  fixture.destroy();
});`,Dt=`import { expect, test } from "vitest";
import { provide } from "@tinker/core";
import { fakeMutation, TestBed } from "@tinker/testing";
import { SAVE } from "./save-token.ts";
import { SaverComponent } from "./saver.ts";

test("a click starts a save, and the test decides what the server answered", async () => {
  const save = fakeMutation<string, string>();
  const fixture = TestBed
    .providers(provide(SAVE, { useValue: save }))
    .component(SaverComponent)
    .build();
  fixture.root.query("button").dispatchEvent("click");
  expect(save.calls).toEqual(["x"]);
  save.resolve("x");
  await fixture.whenStable();
  expect(fixture.root.text()).toContain("succeeded");
  fixture.destroy();
});`,Ot=`import { expect, test } from "vitest";
import { ComponentBuilder, TestBed } from "@tinker/testing";
import { Highlight } from "../highlight/highlight.ts";

test("hovering the paragraph highlights it", () => {
  // The directive goes in a small host component, whose template is the test's.
  const Host = ComponentBuilder.template("<p highlight>x</p>").directives(Highlight).build();
  const fixture = TestBed.component(Host).build();
  fixture.root.query("p").dispatchEvent("mouseenter");
  expect(fixture.root.query("p").element.classList.contains("highlighted")).toBe(true);
  fixture.destroy();
});`,kt=`import { Component, query } from "@tinker/core";

@Component({
  selector: "tk-gauge",
  template: \`<p i18n>gauge</p>\`,
})
export class Gauge {
  show(level: number): void {
    // draws the level
  }
}

@Component({
  selector: "tk-panel",
  template: \`<tk-gauge></tk-gauge><button (click)="report()">Report</button>\`,
  imports: [Gauge],
})
export class Panel {
  readonly gauge = query(Gauge);

  report(): void {
    this.gauge().show(3);
  }
}`,At=`import { Component, inject, InjectionToken, type Resource } from "@tinker/core";

export const USERS = new InjectionToken<Resource<readonly string[]>>("USERS");

@Component({
  selector: "tk-users",
  template: \`
    @match users.state() { @case "loading" { <p i18n>Loading</p> } @default { <p i18n>{{ users.value().length }} users</p> } }
  \`,
})
export class UsersComponent {
  readonly users = inject(USERS);
}`,jt=`import { Component, inject, InjectionToken } from "@tinker/core";
import type { Mutation } from "@tinker/core";

export const SAVE = new InjectionToken<Mutation<string, string>>("SAVE");

@Component({
  selector: "tk-saver",
  template: \`<button (click)="save.mutate('x')">Save</button><p i18n>{{ save.outcome() }}</p>\`,
})
export class SaverComponent {
  readonly save = inject(SAVE);
}`,Mt;(class{static{[Mt,gt]=_t(this,[e({selector:`tk-testing`,template:[{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}},{kind:`element`,name:`article`,children:[{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`Guides · Chapter 9`],expressions:[]}}],attributes:[{name:`class`,value:`eyebrow`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`h1`,children:[{kind:`text`,interpolation:{strings:[`Testing`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A test renders a component the way the app does, then reads the page and clicks it. Tests
        are plain functions that use the TestBed from the testing package. The first section is the
        simplest use: a test that renders a greeting and clicks its button.
      `],expressions:[]}}],attributes:[{name:`class`,value:`lede`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`The simplest use`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`TestBed.component`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` renders a component and returns a fixture. The fixture's
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`root`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` reads the page: its text, and its elements. An input is set before the
        component is rendered, with `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`inputs`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. An event is dispatched on an element, which
        runs the change detection afterwards, so the page shows the result:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`greeting`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`greetingTest`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The test destroys its fixture at the end. The example app's tests do the same, so a fixture
        does not outlive its test.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A test needs a DOM to render into. This repository's test setup provides one, and the
        example app's tests are examples of tests written this way.
      `],expressions:[]}}],attributes:[{name:`class`,value:`note`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Services and tokens`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A test can replace a service or a configuration value, with `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`providers`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, before
        the component is built. The component reads the value the test gives:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`serviceTest`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Mocks`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A mock replaces a child component for one test. It keeps the child's selector, and it renders
        nothing. Its methods are given with `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`methods`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, and a spy can be one of them, so the
        test can check the calls the parent makes. `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`TestBed.override`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` puts the mock in
        place of the child:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`mockSource`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`mockTest`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A mock lists its methods and inputs by hand, so a name that the real class does not have
        is refused. A mock does not copy the child's providers, imports or host bindings.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Fake resources`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`fakeResource`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` is a real resource that the test drives. Its loader does not load
        anything. The test settles the load with `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`resolve`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`fail`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, or
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`triggerAndResolve`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, and the component shows the state that results:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`usersSource`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`fakeResourceTest`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Fake mutations`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`fakeMutation`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` works the same way for writes. The test sees each call's input in
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`calls`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, and decides what the server answered, with `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`resolve`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` or
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`fail`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. A success updates the resource the mutation names, as it does in the app:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`saveSource`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`fakeMutationTest`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Directives`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A directive is tested inside a host component whose template is written in the test. The
        builder takes the directive, and the test renders the host:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`directiveTest`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Waiting and timers`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`whenStable`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` waits until the writes the test has made are rendered, so the test
        can check the page after a fake load or write. A timer's write is not waited for: the test
        must advance the timer itself, or test the write without the timer.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}}],attributes:[{name:`class`,value:`chapter`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
  `],expressions:[]}}],imports:[d]})],[]).c}greeting=St;greetingTest=Ct;serviceTest=wt;mockSource=kt;mockTest=Tt;usersSource=At;saveSource=jt;fakeResourceTest=Et;fakeMutationTest=Dt;directiveTest=Ot;static{gt()}});var Nt;function Pt(e,t,n,r,i,a){var o,s,c,l,u,d,f,p=Symbol.metadata||Symbol.for(`Symbol.metadata`),m=Object.defineProperty,h=Object.create,g=[h(null),h(null)],_=t.length;function v(t,n,r){return function(i,a){n&&(a=i,i=e);for(var o=0;o<t.length;o++)a=t[o].apply(i,r?[a]:[]);return r?a:i}}function y(e,t,n,r){if(typeof e!=`function`&&(r||e!==void 0))throw TypeError(t+` must `+(n||`be`)+` a function`+(r?``:` or undefined`));return e}function b(e,t,n,r,i,a,c,l,u,d,f){function p(e){if(!f(e))throw TypeError(`Attempted to access private element on non-instance`)}var h=[].concat(t[0]),_=t[3],b=!c,x=i===1,S=i===3,C=i===4,w=i===2;function T(t,n,r){return function(i,a){return n&&(a=i,i=e),r&&r(i),E[t].call(i,a)}}if(!b){var E={},D=[],O=S?`get`:C||x?`set`:`value`;if(u?(d||x?E={get:Lt(function(){return _(this)},r,`get`),set:function(e){t[4](this,e)}}:E[O]=_,d||Lt(E[O],r,w?``:O)):d||(E=Object.getOwnPropertyDescriptor(e,r)),!d&&!u){if((s=g[+l][r])&&(s^i)!==7)throw Error(`Decorating two elements with the same name (`+E[O].name+`) is not supported yet`);g[+l][r]=i<3?1:i}}for(var k=e,A=h.length-1;A>=0;A-=n?2:1){var j=y(h[A],`A decorator`,`be`,!0),M=n?h[A-1]:void 0,N={},P={kind:[`field`,`accessor`,`method`,`getter`,`setter`,`class`][i],name:r,metadata:o,addInitializer:function(e,t){if(e.v)throw TypeError(`attempted to call addInitializer after decoration was finished`);y(t,`An initializer`,`be`,!0),a.push(t)}.bind(null,N)};if(b)s=j.call(M,k,P),N.v=1,y(s,`class decorators`,`return`)&&(k=s);else if(P.static=l,P.private=u,s=P.access={has:u?f.bind():function(e){return r in e}},C||(s.get=u?w?function(e){return p(e),E.value}:T(`get`,0,p):function(e){return e[r]}),w||S||(s.set=u?T(`set`,0,p):function(e,t){e[r]=t}),k=j.call(M,x?{get:E.get,set:E.set}:E[O],P),N.v=1,x){if(typeof k==`object`&&k)(s=y(k.get,`accessor.get`))&&(E.get=s),(s=y(k.set,`accessor.set`))&&(E.set=s),(s=y(k.init,`accessor.init`))&&D.unshift(s);else if(k!==void 0)throw TypeError(`accessor decorators must return an object with get, set, or init properties or undefined`)}else y(k,(d?`field`:`method`)+` decorators`,`return`)&&(d?D.unshift(k):E[O]=k)}return i<2&&c.push(v(D,l,1),v(a,l,0)),d||b||(u?x?c.splice(-1,0,T(`get`,l),T(`set`,l)):c.push(w?E[O]:y.call.bind(E[O])):m(e,r,E)),k}function x(e){return m(e,p,{configurable:!0,enumerable:!0,value:o})}return a!==void 0&&(o=a[p]),o=h(o??null),u=[],d=function(e){e&&u.push(v(e))},f=function(t,r){for(var a=0;a<n.length;a++){var o=n[a],s=o[1],d=7&s;if((8&s)==t&&!d==r){var f=o[2],p=!!o[3],m=16&s;b(t?e:e.prototype,o,m,p?`#`+f:Ft(f),d,d<2?[]:t?l||=[]:c||=[],u,!!t,p,r,t&&p?function(t){return Rt(t)===e}:i)}}},f(8,0),f(0,0),f(8,1),f(0,1),d(c),d(l),s=u,_||x(e),{e:s,get c(){var n=[];return _&&[x(e=b(e,[t],r,e.name,5,n)),v(n,1)]}}}function Ft(e){var t=It(e,`string`);return typeof t==`symbol`?t:t+``}function It(e,t){if(typeof e!=`object`||!e)return e;var n;if(typeof Symbol<`u`&&(n=e[Symbol.toPrimitive])!==void 0){var r=n.call(e,t||`default`);if(typeof r!=`object`)return r;throw TypeError(`@@toPrimitive must return a primitive value.`)}return(t===`string`?String:Number)(e)}function Lt(e,t,n){typeof t==`symbol`&&(t=(t=t.description)?`[`+t+`]`:``);try{Object.defineProperty(e,"name",{configurable:!0,value:n?n+` `+t:t})}catch{}return e}function Rt(e){if(Object(e)!==e)throw TypeError(`right-hand side of 'in' should be an object, got `+(e===null?`null`:typeof e));return e}var zt=`@if (count() > 0) {
  <p>Positive</p>
} @else if (count() < 0) {
  <p>Negative</p>
} @else {
  <p>Zero</p>
}`,Bt=`@match status() {
  @case "loading" | "saving" { <p>Working</p> }
  @case "failed" { <p>Failed</p> }
  @default { <p>Ready</p> }
}

@match count() {
  @case 0..9 { <p>One digit</p> }
  @case >= 10 { <p>Two digits or more</p> }
  @default { <p>Below zero</p> }
}

@match response() {
  @case { tag: "ok", value } when value > 2 { <p>Big result {{ value }}</p> }
  @case { tag: "ok", value } { <p>Result {{ value }}</p> }
  @case { tag: "error", message } { <p>Error: {{ message }}</p> }
}`,Vt=`@match todos() {
  @case [] { <li>Nothing to do</li> }
  @default {
    @map todos(); let { id, title, done }; track id {
      <li [class.done]="done">
        {{ $index + 1 }} of {{ $count }}: {{ title }}
        @if ($first) { <em>first</em> }
      </li>
    }
  }
}`,Ht=`@let total = price() * 2;
<p>Total {{ total }}, shown as {{ price() | formatPrice("EUR") }}</p>`,Ut=`// src/format-price/format-price.ts, made with: tinker generate function format-price
import { TemplateFunction, type TemplateFunctionContract } from "@tinker/core";

@TemplateFunction("formatPrice")
export class FormatPriceFunction implements TemplateFunctionContract<[number, string], string> {
  call(value: number, currency: string): string {
    return \`\${value.toFixed(2)} \${currency}\`;
  }
}`,Wt=`<p>{{ $flow(trim, shout)(name()) }}</p>
// trim and shout are template functions, imported like formatPrice.
// $flow applies trim first, then shout, to the same value.`,Gt=`<input #nameField value="Ada" />
<p>The field is an {{ nameField.tagName }}</p>`,Kt=`import { FormatPriceFunction } from "./format-price/format-price.ts";
import { ShoutFunction } from "./shout/shout.ts";
import { TrimFunction } from "./trim/trim.ts";

// the component lists the functions in its imports:
imports: [FormatPriceFunction, ShoutFunction, TrimFunction],`,qt;(class{static{[qt,Nt]=Pt(this,[e({selector:`tk-templates`,template:[{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}},{kind:`element`,name:`article`,children:[{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`Guides · Chapter 5`],expressions:[]}}],attributes:[{name:`class`,value:`eyebrow`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`h1`,children:[{kind:`text`,interpolation:{strings:[`Expressive templates`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A template can choose what to show, repeat a block for each item, name a value, call a
        function, and refer to an element. Each form here reads close to what it shows. The first
        section is the simplest use: a branch that depends on a value.
      `],expressions:[]}}],attributes:[{name:`class`,value:`lede`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`The simplest use`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The if block shows the first branch whose condition is true. Its else branches cover the
        other cases. Only the branch shown is in the page: the others are not created.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`ifElse`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Choosing between cases with match`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The match block tries its cases in order, and shows the first one whose pattern fits the
        value. A case can be a literal, a list of alternatives, a range, an object shape that also
        binds names, or a pattern with a guard after the word when. The default case is shown when
        no case fits:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`match`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The example app's patterns demo shows the rest of the patterns: the negation, the presence
        test, the array patterns, and the Maybe and Either patterns.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Lists`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A list block repeats its markup for each item. Each row has the variables index, first,
        last and count, with no declaration. It takes a name for each item, or a destructuring
        pattern that names the fields. A track clause says which item is which, so a row keeps its
        element when the list changes. The list is often wrapped in a match block for its empty case:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`list`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Names inside a template`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A let declaration names a value for the bindings after it. It is written once, so an
        expression with a cost is computed once for all of them:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`letDecl`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Calling functions`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A template function is a class with a call method. The name it is given is what the
        template calls. A generator writes one, and the component lists it in its imports:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`formatPrice`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The template calls it by name, with arguments that are expressions. Its result is
        remembered for the same arguments, so an expensive function is not run again for values
        it has already seen. A function sees only its arguments, so the template passes the values
        of signals in, as it does with `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`price()`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Composing functions with flow`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The built-in function flow takes template functions and gives one function that applies
        them in order, from left to right. Pass the functions by their bare names, and call the
        result with the value:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`flow`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Piping a value into a function`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A pipe gives the value on its left as the first argument of the function on its right. In
        the example above, `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`price() | formatPrice("EUR")`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` calls the function with the
        price and then the currency.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Template variables`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A hash sign with a name on an element declares a template variable for that element. Read
        it as the element, with its properties, such as `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`tagName`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. A block can read a
        variable declared above it, but not one declared after it:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`reference`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A directive or component on the element is reached in a different way: a hash sign with a
        name and an equals sign with the directive's export name, such as `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`#name="exportAs"`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`,
        gives the directive. The double hash sign gives the component on the element.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Keeping templates readable`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A template should say what it shows, not how it works out the value. Keep the logic in
        the component, as a computed signal, and use template functions for formatting. The
        template does not take arrow functions, so a filter goes in a computed signal in the
        component, not in the template.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`appImports`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}}],attributes:[{name:`class`,value:`chapter`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
  `],expressions:[]}}],imports:[d]})],[]).c}ifElse=zt;match=Bt;list=Vt;letDecl=Ht;formatPrice=Ut;flow=Wt;reference=Gt;appImports=Kt;static{Nt()}});var Jt;function Yt(e,t,n,r,i,a){var o,s,c,l,u,d,f,p=Symbol.metadata||Symbol.for(`Symbol.metadata`),m=Object.defineProperty,h=Object.create,g=[h(null),h(null)],_=t.length;function v(t,n,r){return function(i,a){n&&(a=i,i=e);for(var o=0;o<t.length;o++)a=t[o].apply(i,r?[a]:[]);return r?a:i}}function y(e,t,n,r){if(typeof e!=`function`&&(r||e!==void 0))throw TypeError(t+` must `+(n||`be`)+` a function`+(r?``:` or undefined`));return e}function b(e,t,n,r,i,a,c,l,u,d,f){function p(e){if(!f(e))throw TypeError(`Attempted to access private element on non-instance`)}var h=[].concat(t[0]),_=t[3],b=!c,x=i===1,S=i===3,C=i===4,w=i===2;function T(t,n,r){return function(i,a){return n&&(a=i,i=e),r&&r(i),E[t].call(i,a)}}if(!b){var E={},D=[],O=S?`get`:C||x?`set`:`value`;if(u?(d||x?E={get:Qt(function(){return _(this)},r,`get`),set:function(e){t[4](this,e)}}:E[O]=_,d||Qt(E[O],r,w?``:O)):d||(E=Object.getOwnPropertyDescriptor(e,r)),!d&&!u){if((s=g[+l][r])&&(s^i)!==7)throw Error(`Decorating two elements with the same name (`+E[O].name+`) is not supported yet`);g[+l][r]=i<3?1:i}}for(var k=e,A=h.length-1;A>=0;A-=n?2:1){var j=y(h[A],`A decorator`,`be`,!0),M=n?h[A-1]:void 0,N={},P={kind:[`field`,`accessor`,`method`,`getter`,`setter`,`class`][i],name:r,metadata:o,addInitializer:function(e,t){if(e.v)throw TypeError(`attempted to call addInitializer after decoration was finished`);y(t,`An initializer`,`be`,!0),a.push(t)}.bind(null,N)};if(b)s=j.call(M,k,P),N.v=1,y(s,`class decorators`,`return`)&&(k=s);else if(P.static=l,P.private=u,s=P.access={has:u?f.bind():function(e){return r in e}},C||(s.get=u?w?function(e){return p(e),E.value}:T(`get`,0,p):function(e){return e[r]}),w||S||(s.set=u?T(`set`,0,p):function(e,t){e[r]=t}),k=j.call(M,x?{get:E.get,set:E.set}:E[O],P),N.v=1,x){if(typeof k==`object`&&k)(s=y(k.get,`accessor.get`))&&(E.get=s),(s=y(k.set,`accessor.set`))&&(E.set=s),(s=y(k.init,`accessor.init`))&&D.unshift(s);else if(k!==void 0)throw TypeError(`accessor decorators must return an object with get, set, or init properties or undefined`)}else y(k,(d?`field`:`method`)+` decorators`,`return`)&&(d?D.unshift(k):E[O]=k)}return i<2&&c.push(v(D,l,1),v(a,l,0)),d||b||(u?x?c.splice(-1,0,T(`get`,l),T(`set`,l)):c.push(w?E[O]:y.call.bind(E[O])):m(e,r,E)),k}function x(e){return m(e,p,{configurable:!0,enumerable:!0,value:o})}return a!==void 0&&(o=a[p]),o=h(o??null),u=[],d=function(e){e&&u.push(v(e))},f=function(t,r){for(var a=0;a<n.length;a++){var o=n[a],s=o[1],d=7&s;if((8&s)==t&&!d==r){var f=o[2],p=!!o[3],m=16&s;b(t?e:e.prototype,o,m,p?`#`+f:Xt(f),d,d<2?[]:t?l||=[]:c||=[],u,!!t,p,r,t&&p?function(t){return $t(t)===e}:i)}}},f(8,0),f(0,0),f(8,1),f(0,1),d(c),d(l),s=u,_||x(e),{e:s,get c(){var n=[];return _&&[x(e=b(e,[t],r,e.name,5,n)),v(n,1)]}}}function Xt(e){var t=Zt(e,`string`);return typeof t==`symbol`?t:t+``}function Zt(e,t){if(typeof e!=`object`||!e)return e;var n;if(typeof Symbol<`u`&&(n=e[Symbol.toPrimitive])!==void 0){var r=n.call(e,t||`default`);if(typeof r!=`object`)return r;throw TypeError(`@@toPrimitive must return a primitive value.`)}return(t===`string`?String:Number)(e)}function Qt(e,t,n){typeof t==`symbol`&&(t=(t=t.description)?`[`+t+`]`:``);try{Object.defineProperty(e,"name",{configurable:!0,value:n?n+` `+t:t})}catch{}return e}function $t(e){if(Object(e)!==e)throw TypeError(`right-hand side of 'in' should be an object, got `+(e===null?`null`:typeof e));return e}var en=`tinker generate service cart`,tn=`import { Injectable, signal } from "@tinker/core";

@Injectable({ providedIn: "root" })
export class CartService {
  readonly items = signal<readonly string[]>([]);

  add(item: string): void {
    this.items.update((items) => [...items, item]);
  }
}`,nn=`import { Component, inject } from "@tinker/core";
import { CartService } from "../cart/cart.ts";

@Component({
  selector: "app-cart-button",
  template: \`<button (click)="add()">Add apple ({{ cart.items().length }})</button>\`,
})
export class CartButtonComponent {
  readonly cart = inject(CartService);

  add(): void {
    this.cart.add("apple");
  }
}`,rn=`import { Component, inject, Injectable, signal } from "@tinker/core";

@Injectable()
export class CounterStore {
  readonly count = signal(0);
}

@Component({
  selector: "app-counter",
  template: \`<p i18n>{{ store.count() }}</p>\`,
  providers: [CounterStore],
})
export class CounterComponent {
  readonly store = inject(CounterStore);
}`,an=`// src/config.ts
import { InjectionToken } from "@tinker/core";

export const API_URL = new InjectionToken<string>("API_URL");`,on=`// src/main.ts
import { bootstrap, provide } from "@tinker/core";
import { App } from "./app.ts";
import { API_URL } from "./config.ts";

bootstrap(App, {
  providers: [provide(API_URL, { useValue: "https://api.example.com" })],
});`,sn=`import { Component, inject } from "@tinker/core";
import { API_URL } from "../config.ts";

@Component({
  selector: "app-status",
  template: \`<p i18n>Calling {{ apiUrl }}</p>\`,
})
export class StatusComponent {
  readonly apiUrl = inject(API_URL);
}`,cn=`import { Injectable, provide } from "@tinker/core";

export abstract class Logger {
  abstract log(message: string): void;
}

@Injectable()
export class ConsoleLogger extends Logger {
  log(message: string): void {
    console.info(message);
  }
}

// Given to bootstrap, in providers: a component that asks for Logger gets a ConsoleLogger.
export const LOGGER_PROVIDER = provide(Logger, { useClass: ConsoleLogger });`,ln=`import { Injectable, signal } from "@tinker/core";
import type { OnDestroy } from "@tinker/core";

@Injectable({ providedIn: "root" })
export class TickerService implements OnDestroy {
  readonly ticks = signal(0);
  private readonly id = setInterval(() => this.ticks.update((n) => n + 1), 1000);

  onDestroy(): void {
    clearInterval(this.id);
  }
}`,un=`import { expect, test } from "vitest";
import { CartService } from "./cart.ts";

test("adding an item lists it", () => {
  const cart = new CartService();
  cart.add("apple");
  expect(cart.items()).toEqual(["apple"]);
});`,dn;(class{static{[dn,Jt]=Yt(this,[e({selector:`tk-services-and-injection`,template:[{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}},{kind:`element`,name:`article`,children:[{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`Guides · Chapter 3`],expressions:[]}}],attributes:[{name:`class`,value:`eyebrow`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`h1`,children:[{kind:`text`,interpolation:{strings:[`Services and injection`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A service holds state or logic that components share. A component gets a service with
        the inject function, and never creates one itself. The first section is the simplest use;
        the rest covers where a service lives, and how to configure one.
      `],expressions:[]}}],attributes:[{name:`class`,value:`lede`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`The simplest use`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        Run `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`tinker generate service`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` with a name. It writes a class with the name and
        the word Service, in `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`src/cart/cart.ts`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. Add its state and its methods:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`generate`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`cart`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A component reads the service in a field, with `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`inject`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. The component then
        uses the service's state and methods:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`cartButton`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The service is provided in the root of the app, so there is one cart for every component
        that injects it. Services are not added to any component's imports, so the generator does
        not register them.
      `],expressions:[]}}],attributes:[{name:`class`,value:`note`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Where a service lives`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The generated service is provided in the root, as its decorator says. That is the
        common case: one instance for the whole app. A service with no root setting is provided
        only where it is listed, in a component's `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`providers`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. Each instance of that
        component then gets its own copy, and its children share it. The counter in the example
        app works this way, so each counter has its own count:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`componentStore`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Configuration: tokens and providers`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        Not every value is a class. A configuration value, such as the address of a server, has
        an `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`InjectionToken`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, which is the key that inject reads. The app gives it a
        value once, in the providers it passes to `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`bootstrap`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, with
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`provide`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`config`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`main`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`A component reads the value with inject, like a service:`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`readToken`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The recipe given to `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`provide`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` says where the value comes from. Besides
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`useValue`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, it can be `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`useClass`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, to create a class,
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`useFactory`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, to call a function, or `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`useExisting`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, to use another
        token. A token can also be an abstract class. A component that asks for the abstract class
        gets whichever class the app provides for it:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`logger`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Cleanup`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A service that starts something, such as a timer, stops it in an `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`onDestroy`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        method. The injector that created the service calls that method when it is destroyed. The
        service implements the OnDestroy type, so the compiler checks that the method is there:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`ticker`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Testing a service`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A service that does not inject anything is a plain class, so a test can create it with
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`new`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, as this test does:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`serviceTest`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}}],attributes:[{name:`class`,value:`chapter`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
  `],expressions:[]}}],imports:[d]})],[]).c}generate=en;cart=tn;cartButton=nn;componentStore=rn;config=an;main=on;readToken=sn;logger=cn;ticker=ln;serviceTest=un;static{Jt()}});var fn;function pn(e,t,n,r,i,a){var o,s,c,l,u,d,f,p=Symbol.metadata||Symbol.for(`Symbol.metadata`),m=Object.defineProperty,h=Object.create,g=[h(null),h(null)],_=t.length;function v(t,n,r){return function(i,a){n&&(a=i,i=e);for(var o=0;o<t.length;o++)a=t[o].apply(i,r?[a]:[]);return r?a:i}}function y(e,t,n,r){if(typeof e!=`function`&&(r||e!==void 0))throw TypeError(t+` must `+(n||`be`)+` a function`+(r?``:` or undefined`));return e}function b(e,t,n,r,i,a,c,l,u,d,f){function p(e){if(!f(e))throw TypeError(`Attempted to access private element on non-instance`)}var h=[].concat(t[0]),_=t[3],b=!c,x=i===1,S=i===3,C=i===4,w=i===2;function T(t,n,r){return function(i,a){return n&&(a=i,i=e),r&&r(i),E[t].call(i,a)}}if(!b){var E={},D=[],O=S?`get`:C||x?`set`:`value`;if(u?(d||x?E={get:Q(function(){return _(this)},r,`get`),set:function(e){t[4](this,e)}}:E[O]=_,d||Q(E[O],r,w?``:O)):d||(E=Object.getOwnPropertyDescriptor(e,r)),!d&&!u){if((s=g[+l][r])&&(s^i)!==7)throw Error(`Decorating two elements with the same name (`+E[O].name+`) is not supported yet`);g[+l][r]=i<3?1:i}}for(var k=e,A=h.length-1;A>=0;A-=n?2:1){var j=y(h[A],`A decorator`,`be`,!0),M=n?h[A-1]:void 0,N={},P={kind:[`field`,`accessor`,`method`,`getter`,`setter`,`class`][i],name:r,metadata:o,addInitializer:function(e,t){if(e.v)throw TypeError(`attempted to call addInitializer after decoration was finished`);y(t,`An initializer`,`be`,!0),a.push(t)}.bind(null,N)};if(b)s=j.call(M,k,P),N.v=1,y(s,`class decorators`,`return`)&&(k=s);else if(P.static=l,P.private=u,s=P.access={has:u?f.bind():function(e){return r in e}},C||(s.get=u?w?function(e){return p(e),E.value}:T(`get`,0,p):function(e){return e[r]}),w||S||(s.set=u?T(`set`,0,p):function(e,t){e[r]=t}),k=j.call(M,x?{get:E.get,set:E.set}:E[O],P),N.v=1,x){if(typeof k==`object`&&k)(s=y(k.get,`accessor.get`))&&(E.get=s),(s=y(k.set,`accessor.set`))&&(E.set=s),(s=y(k.init,`accessor.init`))&&D.unshift(s);else if(k!==void 0)throw TypeError(`accessor decorators must return an object with get, set, or init properties or undefined`)}else y(k,(d?`field`:`method`)+` decorators`,`return`)&&(d?D.unshift(k):E[O]=k)}return i<2&&c.push(v(D,l,1),v(a,l,0)),d||b||(u?x?c.splice(-1,0,T(`get`,l),T(`set`,l)):c.push(w?E[O]:y.call.bind(E[O])):m(e,r,E)),k}function x(e){return m(e,p,{configurable:!0,enumerable:!0,value:o})}return a!==void 0&&(o=a[p]),o=h(o??null),u=[],d=function(e){e&&u.push(v(e))},f=function(t,r){for(var a=0;a<n.length;a++){var o=n[a],s=o[1],d=7&s;if((8&s)==t&&!d==r){var f=o[2],p=!!o[3],m=16&s;b(t?e:e.prototype,o,m,p?`#`+f:mn(f),d,d<2?[]:t?l||=[]:c||=[],u,!!t,p,r,t&&p?function(t){return gn(t)===e}:i)}}},f(8,0),f(0,0),f(8,1),f(0,1),d(c),d(l),s=u,_||x(e),{e:s,get c(){var n=[];return _&&[x(e=b(e,[t],r,e.name,5,n)),v(n,1)]}}}function mn(e){var t=hn(e,`string`);return typeof t==`symbol`?t:t+``}function hn(e,t){if(typeof e!=`object`||!e)return e;var n;if(typeof Symbol<`u`&&(n=e[Symbol.toPrimitive])!==void 0){var r=n.call(e,t||`default`);if(typeof r!=`object`)return r;throw TypeError(`@@toPrimitive must return a primitive value.`)}return(t===`string`?String:Number)(e)}function Q(e,t,n){typeof t==`symbol`&&(t=(t=t.description)?`[`+t+`]`:``);try{Object.defineProperty(e,"name",{configurable:!0,value:n?n+` `+t:t})}catch{}return e}function gn(e){if(Object(e)!==e)throw TypeError(`right-hand side of 'in' should be an object, got `+(e===null?`null`:typeof e));return e}var _n=`tinker generate component greeting`,vn=`src/greeting/greeting.ts       the component
src/greeting/greeting.test.ts  its test
src/app.ts                     the greeting is added to its imports`,yn=`import { Component } from "@tinker/core";

@Component({
  selector: "app-greeting",
  template: \`<p i18n>Hello, {{ name }}!</p>\`,
})
export class GreetingComponent {
  readonly name = "world";
}`,bn=`import { Component } from "@tinker/core";
import { GreetingComponent } from "./greeting/greeting.ts";

@Component({
  selector: "app-root",
  template: \`<app-greeting></app-greeting>\`,
  imports: [GreetingComponent],
})
export class App {}`,xn=`// src/card/card.ts
import { Component, input } from "@tinker/core";

@Component({
  selector: "app-card",
  templateUrl: "./card.html",
  styleUrls: ["./card.css"],
})
export class CardComponent {
  readonly title = input.optional("Untitled");
}`,Sn=`<!-- src/card/card.html -->
<article class="card"><h2>{{ title() }}</h2></article>`,Cn=`/* src/card/card.css */
.card { border: 1px solid #ccc; padding: 1rem; border-radius: 8px; }`,wn=`<p>{{ name }}</p>                          text: the value of an expression
<button (click)="increment()">+1</button>  an event: call a method
<p [class.done]="todo.done">…</p>          a class, set by a condition
<app-price [amount]="total"></app-price>   an input, set from a value
@if (count > 0) { <p>Some</p> } @else { <p>None</p> }
@map items; let item; track item.id { <li>{{ $index + 1 }}. {{ item.title }}</li> }`,Tn=`import { Component, input } from "@tinker/core";

@Component({
  selector: "app-price",
  template: \`<p i18n>{{ amount() }} {{ currency() }}</p>\`,
})
export class PriceComponent {
  readonly amount = input<number>();
  readonly currency = input.optional("EUR");
}`,En=`<app-price [amount]="total" currency="USD"></app-price>`,Dn=`import { Component, output } from "@tinker/core";

@Component({
  selector: "app-rating",
  template: \`<button (click)="pick(5)">5 stars</button>\`,
})
export class RatingComponent {
  private readonly rated = output<number>();

  pick(stars: number): void {
    this.rated.emit(stars);
  }
}`,On=`<app-rating (rated)="onRated($event)"></app-rating>`,kn=`import { Component, signal } from "@tinker/core";

@Component({
  selector: "app-counter",
  template: \`
    <p i18n>Count: {{ count() }}</p>
    <button (click)="increment()">+1</button>
  \`,
})
export class CounterComponent {
  readonly count = signal(0);

  increment(): void {
    this.count.update((count) => count + 1);
  }
}`,An=`import { describe, expect, test } from "vitest";
import { GreetingComponent } from "./greeting.ts";

describe("GreetingComponent", () => {
  test("is created", () => {
    expect(new GreetingComponent()).toBeInstanceOf(GreetingComponent);
  });
});`,jn;(class{static{[jn,fn]=pn(this,[e({selector:`tk-writing-a-component`,styles:`
    tk-writing-a-component { display: block; max-width: 46rem; }
  `,template:[{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}},{kind:`element`,name:`article`,children:[{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`Guides · Chapter 2`],expressions:[]}}],attributes:[{name:`class`,value:`eyebrow`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`h1`,children:[{kind:`text`,interpolation:{strings:[`Writing a component`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A component is a class with the Component decorator. It has a selector, a
        template, and the components its template uses. The first section is the simplest use;
        the rest covers each part of a component.
      `],expressions:[]}}],attributes:[{name:`class`,value:`lede`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`The simplest use`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        Run `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`tinker generate component`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` with a name, in the app's folder. It writes a
        component with its test, and adds the component to the root component's imports.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`generate`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`The command writes these files:`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`generatedFiles`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The component is a class in `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`src/greeting/greeting.ts`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. Change its template to
        say hello:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`greeting`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        Then show it in the root component's template. The generator added the class to
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`imports`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, so the template can use its selector, `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`app-greeting`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`useGreeting`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A component can be used in a template only when its class is in that template's
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`imports`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`.
      `],expressions:[]}}],attributes:[{name:`class`,value:`note`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`What the generator writes`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The name is lower case letters, digits and dashes, starting with a letter. The component's
        class is the name in pascal case with `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`Component`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` after it:
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`greeting`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` gives `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`GreetingComponent`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. Its selector is the app's
        prefix, a dash, and the name: `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`app-greeting`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` in an app made with the default
        prefix, which is in `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`tinker.json`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. Add `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`--dry-run`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` to see the files
        without writing them.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`The template`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The template is either a string in `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`template`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, or a file named by
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`templateUrl`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. A file sits next to the component, in the same folder. Here is
        the syntax a template uses, with one line for each form:
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`templateSyntax`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The block forms, the conditional and the list, put their markup in braces, as the lines
        above show. The list form repeats its markup for each item, and `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`track`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` gives
        each item its identity, so a row keeps its element when the list changes.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Styles`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The CSS of a component is in `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`styles`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, as a string, or in the files named by
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`styleUrls`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`. Put the files in the component's folder, with the component.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`templateFile`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`cardHtml`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`cardCss`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`Use it like the greeting, with its title as an attribute:`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`useCard`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Inputs: data in`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`input()`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` declares a value the parent sets from its template, and reading it
        before the template binds it throws. `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`input.optional("EUR")`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` declares a default
        instead: it holds `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`"EUR"`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` until the template sets it. The template sets an input
        with `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`[name]="value"`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, or with a plain attribute, `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`name="text"`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, which
        gives a string.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`price`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`usePrice`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        An input is read as a function, `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`amount()`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, because it is a signal. The
        template reads it the same way.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Outputs: events out`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`output()`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` declares an event the component emits. The parent listens to it with
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`(name)="handler($event)"`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, and `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`$event`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` is the value emitted.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`rating`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`useRating`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`State: signals`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A component keeps its state in signals. The template reads a signal by calling it, and
        it updates when the signal changes. A method changes the signal, with
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`set`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` or `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`update`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`counter`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Services and providers`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        A component reads a service with `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`inject()`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, as a field. A service listed in the
        component's `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`providers`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` is made for each instance of the component, so two
        counters keep two counts. The example app's counter demo shows this, in the folder
        `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`src/examples/demos/counter`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`

      `],expressions:[]}},{kind:`element`,name:`h2`,children:[{kind:`text`,interpolation:{strings:[`Testing`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        The generated test creates the class, to check that it can be built. To test what the
        component renders, use `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`TestBed`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[` from `],expressions:[]}},{kind:`element`,name:`code`,children:[{kind:`text`,interpolation:{strings:[`@tinker/testing`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`, as the
        example app's tests do.
      `],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`tk-code-block`,children:[],attributes:[],classBindings:[],classObjects:[],inputBindings:[{name:`code`,owner:void 0,expression:{kind:`property`,receiver:{kind:`component`},name:`test`}}],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:r.of(d),container:!1},{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}}],attributes:[{name:`class`,value:`chapter`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
  `],expressions:[]}}],imports:[d]})],[]).c}generate=_n;generatedFiles=vn;greeting=yn;useGreeting=bn;templateSyntax=wn;templateFile=xn;cardHtml=Sn;cardCss=Cn;useCard=`<app-card title="Hello"></app-card>`;price=Tn;usePrice=En;rating=Dn;useRating=On;counter=kn;test=An;static{fn()}});var Mn;function Nn(e,t,n,r,i,a){var o,s,c,l,u,d,f,p=Symbol.metadata||Symbol.for(`Symbol.metadata`),m=Object.defineProperty,h=Object.create,g=[h(null),h(null)],_=t.length;function v(t,n,r){return function(i,a){n&&(a=i,i=e);for(var o=0;o<t.length;o++)a=t[o].apply(i,r?[a]:[]);return r?a:i}}function y(e,t,n,r){if(typeof e!=`function`&&(r||e!==void 0))throw TypeError(t+` must `+(n||`be`)+` a function`+(r?``:` or undefined`));return e}function b(e,t,n,r,i,a,c,l,u,d,f){function p(e){if(!f(e))throw TypeError(`Attempted to access private element on non-instance`)}var h=[].concat(t[0]),_=t[3],b=!c,x=i===1,S=i===3,C=i===4,w=i===2;function T(t,n,r){return function(i,a){return n&&(a=i,i=e),r&&r(i),E[t].call(i,a)}}if(!b){var E={},D=[],O=S?`get`:C||x?`set`:`value`;if(u?(d||x?E={get:In(function(){return _(this)},r,`get`),set:function(e){t[4](this,e)}}:E[O]=_,d||In(E[O],r,w?``:O)):d||(E=Object.getOwnPropertyDescriptor(e,r)),!d&&!u){if((s=g[+l][r])&&(s^i)!==7)throw Error(`Decorating two elements with the same name (`+E[O].name+`) is not supported yet`);g[+l][r]=i<3?1:i}}for(var k=e,A=h.length-1;A>=0;A-=n?2:1){var j=y(h[A],`A decorator`,`be`,!0),M=n?h[A-1]:void 0,N={},P={kind:[`field`,`accessor`,`method`,`getter`,`setter`,`class`][i],name:r,metadata:o,addInitializer:function(e,t){if(e.v)throw TypeError(`attempted to call addInitializer after decoration was finished`);y(t,`An initializer`,`be`,!0),a.push(t)}.bind(null,N)};if(b)s=j.call(M,k,P),N.v=1,y(s,`class decorators`,`return`)&&(k=s);else if(P.static=l,P.private=u,s=P.access={has:u?f.bind():function(e){return r in e}},C||(s.get=u?w?function(e){return p(e),E.value}:T(`get`,0,p):function(e){return e[r]}),w||S||(s.set=u?T(`set`,0,p):function(e,t){e[r]=t}),k=j.call(M,x?{get:E.get,set:E.set}:E[O],P),N.v=1,x){if(typeof k==`object`&&k)(s=y(k.get,`accessor.get`))&&(E.get=s),(s=y(k.set,`accessor.set`))&&(E.set=s),(s=y(k.init,`accessor.init`))&&D.unshift(s);else if(k!==void 0)throw TypeError(`accessor decorators must return an object with get, set, or init properties or undefined`)}else y(k,(d?`field`:`method`)+` decorators`,`return`)&&(d?D.unshift(k):E[O]=k)}return i<2&&c.push(v(D,l,1),v(a,l,0)),d||b||(u?x?c.splice(-1,0,T(`get`,l),T(`set`,l)):c.push(w?E[O]:y.call.bind(E[O])):m(e,r,E)),k}function x(e){return m(e,p,{configurable:!0,enumerable:!0,value:o})}return a!==void 0&&(o=a[p]),o=h(o??null),u=[],d=function(e){e&&u.push(v(e))},f=function(t,r){for(var a=0;a<n.length;a++){var o=n[a],s=o[1],d=7&s;if((8&s)==t&&!d==r){var f=o[2],p=!!o[3],m=16&s;b(t?e:e.prototype,o,m,p?`#`+f:Pn(f),d,d<2?[]:t?l||=[]:c||=[],u,!!t,p,r,t&&p?function(t){return Ln(t)===e}:i)}}},f(8,0),f(0,0),f(8,1),f(0,1),d(c),d(l),s=u,_||x(e),{e:s,get c(){var n=[];return _&&[x(e=b(e,[t],r,e.name,5,n)),v(n,1)]}}}function Pn(e){var t=Fn(e,`string`);return typeof t==`symbol`?t:t+``}function Fn(e,t){if(typeof e!=`object`||!e)return e;var n;if(typeof Symbol<`u`&&(n=e[Symbol.toPrimitive])!==void 0){var r=n.call(e,t||`default`);if(typeof r!=`object`)return r;throw TypeError(`@@toPrimitive must return a primitive value.`)}return(t===`string`?String:Number)(e)}function In(e,t,n){typeof t==`symbol`&&(t=(t=t.description)?`[`+t+`]`:``);try{Object.defineProperty(e,"name",{configurable:!0,value:n?n+` `+t:t})}catch{}return e}function Ln(e){if(Object(e)!==e)throw TypeError(`right-hand side of 'in' should be an object, got `+(e===null?`null`:typeof e));return e}var $;(class{static{[$,Mn]=Nn(this,[e({selector:`tk-guides-index`,styles:`
    tk-guides-index { display: block; }
    .guide-cards {
      margin-top: 2rem;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
      gap: 1rem;
    }
    .guide-card {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      padding: 1.1rem 1.2rem;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      text-decoration: none;
    }
    .guide-card:hover { border-color: var(--accent); }
    .guide-card span { color: var(--muted); font-size: 0.9rem; }
  `,template:[{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}},{kind:`element`,name:`header`,children:[{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`Guides`],expressions:[]}}],attributes:[{name:`class`,value:`eyebrow`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`h1`,children:[{kind:`text`,interpolation:{strings:[`Guides`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
      `],expressions:[]}},{kind:`element`,name:`p`,children:[{kind:`text`,interpolation:{strings:[`
        Chapters on using Tinker. Each one starts with the simplest use, with an example, and then
        covers the details.
      `],expressions:[]}}],attributes:[{name:`class`,value:`lede`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}}],attributes:[{name:`class`,value:`intro`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}},{kind:`element`,name:`div`,children:[{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`a`,children:[{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Chapter 1`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`strong`,children:[{kind:`text`,interpolation:{strings:[`Creating a project`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Write a new app with tinker new, and each option the command takes.`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}}],attributes:[{name:`class`,value:`guide-card`},{name:`routerlink`,value:`/guides/creating-a-project`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[i],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`a`,children:[{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Chapter 2`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`strong`,children:[{kind:`text`,interpolation:{strings:[`Writing a component`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Generate a component, then its template, inputs, outputs, state and test.`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}}],attributes:[{name:`class`,value:`guide-card`},{name:`routerlink`,value:`/guides/writing-a-component`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[i],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`a`,children:[{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Chapter 3`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`strong`,children:[{kind:`text`,interpolation:{strings:[`Services and injection`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Share state between components, and configure the app with tokens and providers.`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}}],attributes:[{name:`class`,value:`guide-card`},{name:`routerlink`,value:`/guides/services`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[i],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`a`,children:[{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Chapter 4`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`strong`,children:[{kind:`text`,interpolation:{strings:[`Routes and navigation`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Show a page for each URL, with parameters, links, lazy routes and navigation from code.`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}}],attributes:[{name:`class`,value:`guide-card`},{name:`routerlink`,value:`/guides/routes`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[i],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`a`,children:[{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Chapter 5`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`strong`,children:[{kind:`text`,interpolation:{strings:[`Expressive templates`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Branches, matching, lists, let, template functions, flow, pipes and template variables.`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}}],attributes:[{name:`class`,value:`guide-card`},{name:`routerlink`,value:`/guides/templates`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[i],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`a`,children:[{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Chapter 6`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`strong`,children:[{kind:`text`,interpolation:{strings:[`Signals and resources`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Hold values that update the page, and load data with states, inputs, lazy loads and mutations.`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}}],attributes:[{name:`class`,value:`guide-card`},{name:`routerlink`,value:`/guides/signals-and-resources`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[i],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`a`,children:[{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Chapter 7`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`strong`,children:[{kind:`text`,interpolation:{strings:[`Sending HTTP requests`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Load data with a resource, send changes with a mutation, and add interceptors.`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}}],attributes:[{name:`class`,value:`guide-card`},{name:`routerlink`,value:`/guides/http`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[i],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`a`,children:[{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Chapter 8`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`strong`,children:[{kind:`text`,interpolation:{strings:[`Directives`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Add behaviour to an element with host bindings, listeners, inputs and exportAs.`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}}],attributes:[{name:`class`,value:`guide-card`},{name:`routerlink`,value:`/guides/directives`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[i],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`a`,children:[{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Chapter 9`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`strong`,children:[{kind:`text`,interpolation:{strings:[`Testing`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Render components in tests, and replace children, services and resources with mocks and fakes.`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}}],attributes:[{name:`class`,value:`guide-card`},{name:`routerlink`,value:`/guides/testing`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[i],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`a`,children:[{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Chapter 10`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`strong`,children:[{kind:`text`,interpolation:{strings:[`Values that may be missing or fail`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Read Maybe and Either with match, chain steps on the success path, and compose functions.`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}}],attributes:[{name:`class`,value:`guide-card`},{name:`routerlink`,value:`/guides/maybe-and-either`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[i],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}},{kind:`element`,name:`a`,children:[{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Chapter 11`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`strong`,children:[{kind:`text`,interpolation:{strings:[`Tasks, streams and emitters`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
          `],expressions:[]}},{kind:`element`,name:`span`,children:[{kind:`text`,interpolation:{strings:[`Run tasks that can be cancelled, share values with an emitter, and switch to the newest request.`],expressions:[]}}],attributes:[],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
        `],expressions:[]}}],attributes:[{name:`class`,value:`guide-card`},{name:`routerlink`,value:`/guides/tasks-and-streams`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[i],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
    `],expressions:[]}}],attributes:[{name:`class`,value:`guide-cards`}],classBindings:[],classObjects:[],inputBindings:[],outputBindings:[],styleBindings:[],attributeBindings:[],twoWayBindings:[],references:[],directives:[],component:t.of(),container:!1},{kind:`text`,interpolation:{strings:[`
  `],expressions:[]}}],imports:[i]})],[]).c}static{Mn()}});var Rn=[{path:``,component:$},{path:`creating-a-project`,component:D},{path:`writing-a-component`,component:jn},{path:`services`,component:dn},{path:`routes`,component:I},{path:`templates`,component:qt},{path:`signals-and-resources`,component:J},{path:`http`,component:H},{path:`directives`,component:z},{path:`testing`,component:Mt},{path:`maybe-and-either`,component:G},{path:`tasks-and-streams`,component:Z}];export{Rn as GUIDE_CHILDREN};