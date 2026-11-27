/**
 * 经典题头图（Classic Title Images）
 *
 * 在 SiYuan 新版「图片图库」之外，恢复 v3.7.1 及更早版本内置的 74 款 CSS 渐变/纹理题头图。
 * 插件不修改 SiYuan 源码，也不覆盖官方功能：
 *   1. 官方图库（内置按钮）顶部多出一个「经典图案」分类，图片分类照常使用；
 *   2. 题头图工具栏多一个按钮，可直接打开复刻旧版的选择器；
 *   3. 可选：题头图上的骰子（随机）按钮改为从 74 款经典图案中随机。
 *
 * 选中图案后，写入方式与官方完全一致：修改 Background.ial["title-img"] -> Background.render()
 * -> POST /api/attr/setBlockAttrs。因此文档属性、导出、同步、其他客户端都能正常识别。
 */
const {
    Plugin,
    Dialog,
    Setting,
    fetchPost,
    getAllEditor,
    showMessage,
} = require("siyuan");

// 由 scripts/build.mjs 生成，请勿手工修改本段数据。
// 来源: siyuan c901a60323 app/src/protyle/header/Background.ts
// 校验: 与 v3.7.1 逐条一致，共 74 条，sha256 前缀 4f8504248ee65e7a
const CLASSIC_BGS = [
    "background:radial-gradient(black 3px, transparent 4px),radial-gradient(black 3px, transparent 4px),linear-gradient(#fff 4px, transparent 0),linear-gradient(45deg, transparent 74px, transparent 75px, #a4a4a4 75px, #a4a4a4 76px, transparent 77px, transparent 109px),linear-gradient(-45deg, transparent 75px, transparent 76px, #a4a4a4 76px, #a4a4a4 77px, transparent 78px, transparent 109px),#fff;background-size: 109px 109px, 109px 109px,100% 6px, 109px 109px, 109px 109px;background-position: 54px 55px, 0px 0px, 0px 0px, 0px 0px, 0px 0px;",
    "background: linear-gradient(45deg, #dca 12%, transparent 0, transparent 88%, #dca 0),linear-gradient(135deg, transparent 37%, #a85 0, #a85 63%, transparent 0),linear-gradient(45deg, transparent 37%, #dca 0, #dca 63%, transparent 0) #753;background-size: 25px 25px;",
    "background: linear-gradient(315deg, transparent 75%, #d45d55 0)-10px 0, linear-gradient(45deg, transparent 75%, #d45d55 0)-10px 0, linear-gradient(135deg, #a7332b 50%, transparent 0) 0 0, linear-gradient(45deg, #6a201b 50%, #561a16 0) 0 0 #561a16;background-size: 20px 20px;",
    "background: linear-gradient(#ffffff 50%, rgba(255,255,255,0) 0) 0 0, radial-gradient(circle closest-side, #FFFFFF 53%, rgba(255,255,255,0) 0) 0 0, radial-gradient(circle closest-side, #FFFFFF 50%, rgba(255,255,255,0) 0) 55px 0 #48B;background-size: 110px 200px;background-repeat: repeat-x;",
    "background:radial-gradient(circle farthest-side at 0% 50%,#fb1 23.5%,rgba(240,166,17,0) 0)21px 30px, radial-gradient(circle farthest-side at 0% 50%,#B71 24%,rgba(240,166,17,0) 0)19px 30px, linear-gradient(#fb1 14%,rgba(240,166,17,0) 0, rgba(240,166,17,0) 85%,#fb1 0)0 0, linear-gradient(150deg,#fb1 24%,#B71 0,#B71 26%,rgba(240,166,17,0) 0,rgba(240,166,17,0) 74%,#B71 0,#B71 76%,#fb1 0)0 0, linear-gradient(30deg,#fb1 24%,#B71 0,#B71 26%,rgba(240,166,17,0) 0,rgba(240,166,17,0) 74%,#B71 0,#B71 76%,#fb1 0)0 0, linear-gradient(90deg,#B71 2%,#fb1 0,#fb1 98%,#B71 0%)0 0 #fb1;background-size: 40px 60px;",
    "background-color: gray;background-image: linear-gradient(transparent 50%, rgba(255,255,255,.5) 50%);background-size: 50px 50px;",
    "background-color: gray;background-image: linear-gradient(90deg, transparent 50%, rgba(255,255,255,.5) 50%);background-size: 50px 50px;",
    "background-color: #026873;background-image: linear-gradient(90deg, rgba(255,255,255,.07) 50%, transparent 50%),linear-gradient(90deg, rgba(255,255,255,.13) 50%, transparent 50%),linear-gradient(90deg, transparent 50%, rgba(255,255,255,.17) 50%),linear-gradient(90deg, transparent 50%, rgba(255,255,255,.19) 50%);background-size: 13px, 29px, 37px, 53px;",
    "background-color: gray;background-image: repeating-linear-gradient(45deg, transparent, transparent 35px, rgba(255,255,255,.5) 35px, rgba(255,255,255,.5) 70px);",
    "background-color:white;background-image: linear-gradient(90deg, rgba(200,0,0,.5) 50%, transparent 50%),linear-gradient(rgba(200,0,0,.5) 50%, transparent 50%);background-size:50px 50px;",
    "background-color:#269;background-image: linear-gradient(white 2px, transparent 2px),linear-gradient(90deg, white 2px, transparent 2px),linear-gradient(rgba(255,255,255,.3) 1px, transparent 1px),linear-gradient(90deg, rgba(255,255,255,.3) 1px, transparent 1px);background-size: 100px 100px, 100px 100px, 20px 20px, 20px 20px;background-position:-2px -2px, -2px -2px, -1px -1px, -1px -1px;",
    "background-color: #fff;background-image:linear-gradient(90deg, transparent 79px, #abced4 79px, #abced4 81px, transparent 81px),linear-gradient(#eee .1em, transparent .1em);background-size: 100% 1.2em;",
    "background-color: hsl(34, 53%, 82%);background-image: repeating-linear-gradient(45deg, transparent 5px, hsla(197, 62%, 11%, 0.5) 5px, hsla(197, 62%, 11%, 0.5) 10px, hsla(5, 53%, 63%, 0) 10px, hsla(5, 53%, 63%, 0) 35px, hsla(5, 53%, 63%, 0.5) 35px, hsla(5, 53%, 63%, 0.5) 40px, hsla(197, 62%, 11%, 0.5) 40px, hsla(197, 62%, 11%, 0.5) 50px, hsla(197, 62%, 11%, 0) 50px, hsla(197, 62%, 11%, 0) 60px, hsla(5, 53%, 63%, 0.5) 60px, hsla(5, 53%, 63%, 0.5) 70px, hsla(35, 91%, 65%, 0.5) 70px, hsla(35, 91%, 65%, 0.5) 80px, hsla(35, 91%, 65%, 0) 80px, hsla(35, 91%, 65%, 0) 90px, hsla(5, 53%, 63%, 0.5) 90px, hsla(5, 53%, 63%, 0.5) 110px, hsla(5, 53%, 63%, 0) 110px, hsla(5, 53%, 63%, 0) 120px, hsla(197, 62%, 11%, 0.5) 120px, hsla(197, 62%, 11%, 0.5) 140px),repeating-linear-gradient(135deg, transparent 5px, hsla(197, 62%, 11%, 0.5) 5px, hsla(197, 62%, 11%, 0.5) 10px, hsla(5, 53%, 63%, 0) 10px, hsla(5, 53%, 63%, 0) 35px, hsla(5, 53%, 63%, 0.5) 35px, hsla(5, 53%, 63%, 0.5) 40px, hsla(197, 62%, 11%, 0.5) 40px, hsla(197, 62%, 11%, 0.5) 50px, hsla(197, 62%, 11%, 0) 50px, hsla(197, 62%, 11%, 0) 60px, hsla(5, 53%, 63%, 0.5) 60px, hsla(5, 53%, 63%, 0.5) 70px, hsla(35, 91%, 65%, 0.5) 70px, hsla(35, 91%, 65%, 0.5) 80px, hsla(35, 91%, 65%, 0) 80px, hsla(35, 91%, 65%, 0) 90px, hsla(5, 53%, 63%, 0.5) 90px, hsla(5, 53%, 63%, 0.5) 110px, hsla(5, 53%, 63%, 0) 110px, hsla(5, 53%, 63%, 0) 140px, hsla(197, 62%, 11%, 0.5) 140px, hsla(197, 62%, 11%, 0.5) 160px);",
    "background-color: hsl(2, 57%, 40%);background-image: repeating-linear-gradient(transparent, transparent 50px, rgba(0,0,0,.4) 50px, rgba(0,0,0,.4) 53px, transparent 53px, transparent 63px, rgba(0,0,0,.4) 63px, rgba(0,0,0,.4) 66px, transparent 66px, transparent 116px, rgba(0,0,0,.5) 116px, rgba(0,0,0,.5) 166px, rgba(255,255,255,.2) 166px, rgba(255,255,255,.2) 169px, rgba(0,0,0,.5) 169px, rgba(0,0,0,.5) 179px, rgba(255,255,255,.2) 179px, rgba(255,255,255,.2) 182px, rgba(0,0,0,.5) 182px, rgba(0,0,0,.5) 232px, transparent 232px),repeating-linear-gradient(270deg, transparent, transparent 50px, rgba(0,0,0,.4) 50px, rgba(0,0,0,.4) 53px, transparent 53px, transparent 63px, rgba(0,0,0,.4) 63px, rgba(0,0,0,.4) 66px, transparent 66px, transparent 116px, rgba(0,0,0,.5) 116px, rgba(0,0,0,.5) 166px, rgba(255,255,255,.2) 166px, rgba(255,255,255,.2) 169px, rgba(0,0,0,.5) 169px, rgba(0,0,0,.5) 179px, rgba(255,255,255,.2) 179px, rgba(255,255,255,.2) 182px, rgba(0,0,0,.5) 182px, rgba(0,0,0,.5) 232px, transparent 232px),repeating-linear-gradient(125deg, transparent, transparent 2px, rgba(0,0,0,.2) 2px, rgba(0,0,0,.2) 3px, transparent 3px, transparent 5px, rgba(0,0,0,.2) 5px);",
    "background-color: #eee;background-image: linear-gradient(45deg, black 25%, transparent 25%, transparent 75%, black 75%, black),linear-gradient(-45deg, black 25%, transparent 25%, transparent 75%, black 75%, black);background-size: 60px 60px;",
    "background-color: #eee;background-image: linear-gradient(45deg, black 25%, transparent 25%, transparent 75%, black 75%, black),linear-gradient(45deg, black 25%, transparent 25%, transparent 75%, black 75%, black);background-size: 60px 60px;background-position: 0 0, 30px 30px;",
    "background:linear-gradient(-45deg, white 25%, transparent 25%, transparent 75%, black 75%, black) 0 0, linear-gradient(-45deg, black 25%, transparent 25%, transparent 75%, white 75%, white) 1em 1em, linear-gradient(45deg, black 17%, transparent 17%, transparent 25%, black 25%, black 36%, transparent 36%, transparent 64%, black 64%, black 75%, transparent 75%, transparent 83%, black 83%) 1em 1em;background-color: white;background-size: 2em 2em;",
    "background-color:#001;background-image: radial-gradient(white 15%, transparent 16%),radial-gradient(white 15%, transparent 16%);background-size: 60px 60px;background-position: 0 0, 30px 30px;",
    "background-color:#556;background-image: linear-gradient(30deg, #445 12%, transparent 12.5%, transparent 87%, #445 87.5%, #445),linear-gradient(150deg, #445 12%, transparent 12.5%, transparent 87%, #445 87.5%, #445),linear-gradient(30deg, #445 12%, transparent 12.5%, transparent 87%, #445 87.5%, #445),linear-gradient(150deg, #445 12%, transparent 12.5%, transparent 87%, #445 87.5%, #445),linear-gradient(60deg, #99a 25%, transparent 25.5%, transparent 75%, #99a 75%, #99a),linear-gradient(60deg, #99a 25%, transparent 25.5%, transparent 75%, #99a 75%, #99a);background-size:80px 140px;background-position: 0 0, 0 0, 40px 70px, 40px 70px, 0 0, 40px 70px;",
    "background-color:silver;background-image:radial-gradient(circle at 100% 150%, silver 24%, white 24%, white 28%, silver 28%, silver 36%, white 36%, white 40%, transparent 40%, transparent),radial-gradient(circle at 0    150%, silver 24%, white 24%, white 28%, silver 28%, silver 36%, white 36%, white 40%, transparent 40%, transparent),radial-gradient(circle at 50%  100%, white 10%, silver 10%, silver 23%, white 23%, white 30%, silver 30%, silver 43%, white 43%, white 50%, silver 50%, silver 63%, white 63%, white 71%, transparent 71%, transparent),radial-gradient(circle at 100% 50%, white 5%, silver 5%, silver 15%, white 15%, white 20%, silver 20%, silver 29%, white 29%, white 34%, silver 34%, silver 44%, white 44%, white 49%, transparent 49%, transparent),radial-gradient(circle at 0    50%, white 5%, silver 5%, silver 15%, white 15%, white 20%, silver 20%, silver 29%, white 29%, white 34%, silver 34%, silver 44%, white 44%, white 49%, transparent 49%, transparent);background-size: 100px 50px;",
    "background-color: silver;background-image: linear-gradient(335deg, #b00 23px, transparent 23px),linear-gradient(155deg, #d00 23px, transparent 23px),linear-gradient(335deg, #b00 23px, transparent 23px),linear-gradient(155deg, #d00 23px, transparent 23px);background-size: 58px 58px;background-position: 0px 2px, 4px 35px, 29px 31px, 34px 6px;",
    "background-color:#def;background-image: radial-gradient(closest-side, transparent 98%, rgba(0,0,0,.3) 99%),radial-gradient(closest-side, transparent 98%, rgba(0,0,0,.3) 99%);background-size:80px 80px;background-position:0 0, 40px 40px;",
    "background-image:radial-gradient(closest-side, transparent 0%, transparent 75%, #B6CC66 76%, #B6CC66 85%, #EDFFDB 86%, #EDFFDB 94%, #FFFFFF 95%, #FFFFFF 103%, #D9E6A7 104%, #D9E6A7 112%, #798B3C 113%, #798B3C 121%, #FFFFFF 122%, #FFFFFF 130%, #E0EAD7 131%, #E0EAD7 140%),radial-gradient(closest-side, transparent 0%, transparent 75%, #B6CC66 76%, #B6CC66 85%, #EDFFDB 86%, #EDFFDB 94%, #FFFFFF 95%, #FFFFFF 103%, #D9E6A7 104%, #D9E6A7 112%, #798B3C 113%, #798B3C 121%, #FFFFFF 122%, #FFFFFF 130%, #E0EAD7 131%, #E0EAD7 140%);background-size: 110px 110px;background-color: #C8D3A7;background-position: 0 0, 55px 55px;",
    "background:linear-gradient(324deg, #232927 4%,   transparent 4%) -70px 43px, linear-gradient( 36deg, #232927 4%,   transparent 4%) 30px 43px, linear-gradient( 72deg, #e3d7bf 8.5%, transparent 8.5%) 30px 43px, linear-gradient(288deg, #e3d7bf 8.5%, transparent 8.5%) -70px 43px, linear-gradient(216deg, #e3d7bf 7.5%, transparent 7.5%) -70px 23px, linear-gradient(144deg, #e3d7bf 7.5%, transparent 7.5%) 30px 23px, linear-gradient(324deg, #232927 4%,   transparent 4%) -20px 93px, linear-gradient( 36deg, #232927 4%,   transparent 4%) 80px 93px, linear-gradient( 72deg, #e3d7bf 8.5%, transparent 8.5%) 80px 93px, linear-gradient(288deg, #e3d7bf 8.5%, transparent 8.5%) -20px 93px, linear-gradient(216deg, #e3d7bf 7.5%, transparent 7.5%) -20px 73px, linear-gradient(144deg, #e3d7bf 7.5%, transparent 7.5%) 80px 73px;background-color: #232927;background-size: 100px 100px;",
    "background:radial-gradient(circle at 50% 59%, #D2CAAB 3%, #364E27 4%, #364E27 11%, rgba(54,78,39,0) 12%, rgba(54,78,39,0)) 50px 0, radial-gradient(circle at 50% 41%, #364E27 3%, #D2CAAB 4%, #D2CAAB 11%, rgba(210,202,171,0) 12%, rgba(210,202,171,0)) 50px 0, radial-gradient(circle at 50% 59%, #D2CAAB 3%, #364E27 4%, #364E27 11%, rgba(54,78,39,0) 12%, rgba(54,78,39,0)) 0 50px, radial-gradient(circle at 50% 41%, #364E27 3%, #D2CAAB 4%, #D2CAAB 11%, rgba(210,202,171,0) 12%, rgba(210,202,171,0)) 0 50px, radial-gradient(circle at 100% 50%, #D2CAAB 16%, rgba(210,202,171,0) 17%),radial-gradient(circle at 0% 50%, #364E27 16%, rgba(54,78,39,0) 17%),radial-gradient(circle at 100% 50%, #D2CAAB 16%, rgba(210,202,171,0) 17%) 50px 50px, radial-gradient(circle at 0% 50%, #364E27 16%, rgba(54,78,39,0) 17%) 50px 50px;background-color:#63773F;background-size:100px 100px;",
    "background:radial-gradient(circle, transparent 20%, slategray 20%, slategray 80%, transparent 80%, transparent),radial-gradient(circle, transparent 20%, slategray 20%, slategray 80%, transparent 80%, transparent) 50px 50px, linear-gradient(#A8B1BB 8px, transparent 8px) 0 -4px, linear-gradient(90deg, #A8B1BB 8px, transparent 8px) -4px 0;background-color: slategray;background-size:100px 100px, 100px 100px, 50px 50px, 50px 50px;",
    "background:radial-gradient(circle at 100% 50%, transparent 20%, rgba(255,255,255,.3) 21%, rgba(255,255,255,.3) 34%, transparent 35%, transparent),radial-gradient(circle at 0% 50%, transparent 20%, rgba(255,255,255,.3) 21%, rgba(255,255,255,.3) 34%, transparent 35%, transparent) 0 -50px;background-color: slategray;background-size:75px 100px;",
    "background-color: #FF7D9D;background-size: 58px 58px;background-position: 0px 2px, 4px 35px, 29px 31px, 33px 6px, 0px 36px, 4px 2px, 29px 6px, 33px 30px;background-image:linear-gradient(335deg, #C90032 23px, transparent 23px),linear-gradient(155deg, #C90032 23px, transparent 23px),linear-gradient(335deg, #C90032 23px, transparent 23px),linear-gradient(155deg, #C90032 23px, transparent 23px),linear-gradient(335deg, #C90032 10px, transparent 10px),linear-gradient(155deg, #C90032 10px, transparent 10px),linear-gradient(335deg, #C90032 10px, transparent 10px),linear-gradient(155deg, #C90032 10px, transparent 10px);",
    "background-color: #6d695c;background-image:repeating-linear-gradient(120deg, rgba(255,255,255,.1), rgba(255,255,255,.1) 1px, transparent 1px, transparent 60px),repeating-linear-gradient(60deg, rgba(255,255,255,.1), rgba(255,255,255,.1) 1px, transparent 1px, transparent 60px),linear-gradient(60deg, rgba(0,0,0,.1) 25%, transparent 25%, transparent 75%, rgba(0,0,0,.1) 75%, rgba(0,0,0,.1)),linear-gradient(120deg, rgba(0,0,0,.1) 25%, transparent 25%, transparent 75%, rgba(0,0,0,.1) 75%, rgba(0,0,0,.1));background-size: 70px 120px;",
    "background:radial-gradient(circle closest-side at 60% 43%, #b03 26%, rgba(187,0,51,0) 27%),radial-gradient(circle closest-side at 40% 43%, #b03 26%, rgba(187,0,51,0) 27%),radial-gradient(circle closest-side at 40% 22%, #d35 45%, rgba(221,51,85,0) 46%),radial-gradient(circle closest-side at 60% 22%, #d35 45%, rgba(221,51,85,0) 46%),radial-gradient(circle closest-side at 50% 35%, #d35 30%, rgba(221,51,85,0) 31%),radial-gradient(circle closest-side at 60% 43%, #b03 26%, rgba(187,0,51,0) 27%) 50px 50px, radial-gradient(circle closest-side at 40% 43%, #b03 26%, rgba(187,0,51,0) 27%) 50px 50px, radial-gradient(circle closest-side at 40% 22%, #d35 45%, rgba(221,51,85,0) 46%) 50px 50px, radial-gradient(circle closest-side at 60% 22%, #d35 45%, rgba(221,51,85,0) 46%) 50px 50px, radial-gradient(circle closest-side at 50% 35%, #d35 30%, rgba(221,51,85,0) 31%) 50px 50px;background-color:#b03;background-size:100px 100px;",
    "background:radial-gradient(black 15%, transparent 16%) 0 0, radial-gradient(black 15%, transparent 16%) 8px 8px, radial-gradient(rgba(255,255,255,.1) 15%, transparent 20%) 0 1px, radial-gradient(rgba(255,255,255,.1) 15%, transparent 20%) 8px 9px;background-color:#282828;background-size:16px 16px;",
    "background:linear-gradient(27deg, #151515 5px, transparent 5px) 0 5px, linear-gradient(207deg, #151515 5px, transparent 5px) 10px 0px, linear-gradient(27deg, #222 5px, transparent 5px) 0px 10px, linear-gradient(207deg, #222 5px, transparent 5px) 10px 5px, linear-gradient(90deg, #1b1b1b 10px, transparent 10px),linear-gradient(#1d1d1d 25%, #1a1a1a 25%, #1a1a1a 50%, transparent 50%, transparent 75%, #242424 75%, #242424);background-color: #131313;background-size: 20px 20px;",
    "background:radial-gradient(rgba(255,255,255,0) 0, rgba(255,255,255,.15) 30%, rgba(255,255,255,.3) 32%, rgba(255,255,255,0) 33%) 0 0, radial-gradient(rgba(255,255,255,0) 0, rgba(255,255,255,.1) 11%, rgba(255,255,255,.3) 13%, rgba(255,255,255,0) 14%) 0 0, radial-gradient(rgba(255,255,255,0) 0, rgba(255,255,255,.2) 17%, rgba(255,255,255,.43) 19%, rgba(255,255,255,0) 20%) 0 110px, radial-gradient(rgba(255,255,255,0) 0, rgba(255,255,255,.2) 11%, rgba(255,255,255,.4) 13%, rgba(255,255,255,0) 14%) -130px -170px, radial-gradient(rgba(255,255,255,0) 0, rgba(255,255,255,.2) 11%, rgba(255,255,255,.4) 13%, rgba(255,255,255,0) 14%) 130px 370px, radial-gradient(rgba(255,255,255,0) 0, rgba(255,255,255,.1) 11%, rgba(255,255,255,.2) 13%, rgba(255,255,255,0) 14%) 0 0, linear-gradient(45deg, #343702 0%, #184500 20%, #187546 30%, #006782 40%, #0b1284 50%, #760ea1 60%, #83096e 70%, #840b2a 80%, #b13e12 90%, #e27412 100%);background-size: 470px 470px, 970px 970px, 410px 410px, 610px 610px, 530px 530px, 730px 730px, 100% 100%;background-color: #840b2a;",
    "background-color:white;background-image:radial-gradient(midnightblue 9px, transparent 10px),repeating-radial-gradient(midnightblue 0, midnightblue 4px, transparent 5px, transparent 20px, midnightblue 21px, midnightblue 25px, transparent 26px, transparent 50px);background-size: 30px 30px, 90px 90px;background-position: 0 0;",
    "background-color:black;background-image:radial-gradient(white, rgba(255,255,255,.2) 2px, transparent 40px),radial-gradient(white, rgba(255,255,255,.15) 1px, transparent 30px),radial-gradient(white, rgba(255,255,255,.1) 2px, transparent 40px),radial-gradient(rgba(255,255,255,.4), rgba(255,255,255,.1) 2px, transparent 30px);background-size: 550px 550px, 350px 350px, 250px 250px, 150px 150px;background-position: 0 0, 40px 60px, 130px 270px, 70px 100px;",
    "background:radial-gradient(hsl(0, 100%, 27%) 4%, hsl(0, 100%, 18%) 9%, hsla(0, 100%, 20%, 0) 9%) 0 0, radial-gradient(hsl(0, 100%, 27%) 4%, hsl(0, 100%, 18%) 8%, hsla(0, 100%, 20%, 0) 10%) 50px 50px, radial-gradient(hsla(0, 100%, 30%, 0.8) 20%, hsla(0, 100%, 20%, 0)) 50px 0, radial-gradient(hsla(0, 100%, 30%, 0.8) 20%, hsla(0, 100%, 20%, 0)) 0 50px, radial-gradient(hsla(0, 100%, 20%, 1) 35%, hsla(0, 100%, 20%, 0) 60%) 50px 0, radial-gradient(hsla(0, 100%, 20%, 1) 35%, hsla(0, 100%, 20%, 0) 60%) 100px 50px, radial-gradient(hsla(0, 100%, 15%, 0.7), hsla(0, 100%, 20%, 0)) 0 0, radial-gradient(hsla(0, 100%, 15%, 0.7), hsla(0, 100%, 20%, 0)) 50px 50px, linear-gradient(45deg, hsla(0, 100%, 20%, 0) 49%, hsla(0, 100%, 0%, 1) 50%, hsla(0, 100%, 20%, 0) 70%) 0 0, linear-gradient(-45deg, hsla(0, 100%, 20%, 0) 49%, hsla(0, 100%, 0%, 1) 50%, hsla(0, 100%, 20%, 0) 70%) 0 0;background-color: #300;background-size: 100px 100px;",
    "background:linear-gradient(135deg, #708090 21px, #d9ecff 22px, #d9ecff 24px, transparent 24px, transparent 67px, #d9ecff 67px, #d9ecff 69px, transparent 69px),linear-gradient(225deg, #708090 21px, #d9ecff 22px, #d9ecff 24px, transparent 24px, transparent 67px, #d9ecff 67px, #d9ecff 69px, transparent 69px)0 64px;background-color:#708090;background-size: 64px 128px;",
    "background:linear-gradient(135deg, #ECEDDC 25%, transparent 25%) -50px 0, linear-gradient(225deg, #ECEDDC 25%, transparent 25%) -50px 0, linear-gradient(315deg, #ECEDDC 25%, transparent 25%),linear-gradient(45deg, #ECEDDC 25%, transparent 25%);background-size: 100px 100px;background-color: #EC173A;",
    "background:linear-gradient(45deg, #92baac 45px, transparent 45px)64px 64px, linear-gradient(45deg, #92baac 45px, transparent 45px,transparent 91px, #e1ebbd 91px, #e1ebbd 135px, transparent 135px),linear-gradient(-45deg, #92baac 23px, transparent 23px, transparent 68px,#92baac 68px,#92baac 113px,transparent 113px,transparent 158px,#92baac 158px);background-color:#e1ebbd;background-size: 128px 128px;",
    "background:linear-gradient(63deg, #999 23%, transparent 23%) 7px 0,linear-gradient(63deg, transparent 74%, #999 78%),linear-gradient(63deg, transparent 34%, #999 38%, #999 58%, transparent 62%),#444;background-size: 16px 48px;",
    "background:#36c;background:linear-gradient(115deg, transparent 75%, rgba(255,255,255,.8) 75%) 0 0,linear-gradient(245deg, transparent 75%, rgba(255,255,255,.8) 75%) 0 0,linear-gradient(115deg, transparent 75%, rgba(255,255,255,.8) 75%) 7px -15px,linear-gradient(245deg, transparent 75%, rgba(255,255,255,.8) 75%) 7px -15px,#36c;background-size: 15px 30px;",
    "background:radial-gradient(circle at 0% 50%, rgba(96, 16, 48, 0) 9px, #613 10px, rgba(96, 16, 48, 0) 11px) 0px 10px,radial-gradient(at 100% 100%,rgba(96, 16, 48, 0) 9px, #613 10px, rgba(96, 16, 48, 0) 11px),#8a3;background-size: 20px 20px;",
    "background-image:linear-gradient(to top, #a18cd1 0%, #fbc2eb 100%)",
    "background-image:linear-gradient(to top, #fbc2eb 0%, #a6c1ee 100%)",
    "background-image:linear-gradient(120deg, #a6c0fe 0%, #f68084 100%)",
    "background-image:linear-gradient(120deg, #e0c3fc 0%, #8ec5fc 100%)",
    "background-image:linear-gradient(to right, #fa709a 0%, #fee140 100%)",
    "background-image:linear-gradient(to top, #30cfd0 0%, #330867 100%)",
    "background-image:linear-gradient(to top, #a8edea 0%, #fed6e3 100%)",
    "background-image:linear-gradient(to top, #d299c2 0%, #fef9d7 100%)",
    "background-image:linear-gradient(to top, #fddb92 0%, #d1fdff 100%)",
    "background-image:linear-gradient(to top, #9890e3 0%, #b1f4cf 100%)",
    "background-image:linear-gradient(to top, #96fbc4 0%, #f9f586 100%)",
    "background-image:linear-gradient(to right, #eea2a2 0%, #bbc1bf 19%, #57c6e1 42%, #b49fda 79%, #7ac5d8 100%)",
    "background-image:linear-gradient(to top, #9795f0 0%, #fbc8d4 100%)",
    "background-image:linear-gradient(to top, #3f51b1 0%, #5a55ae 13%, #7b5fac 25%, #8f6aae 38%, #a86aa4 50%, #cc6b8e 62%, #f18271 75%, #f3a469 87%, #f7c978 100%)",
    "background-image:linear-gradient(to top, #f43b47 0%, #453a94 100%)",
    "background-image:linear-gradient(to top, #88d3ce 0%, #6e45e2 100%)",
    "background-image:linear-gradient(to top, #d9afd9 0%, #97d9e1 100%)",
    "background-image:linear-gradient(-20deg, #b721ff 0%, #21d4fd 100%)",
    "background-image:linear-gradient(60deg, #abecd6 0%, #fbed96 100%)",
    "background-image:linear-gradient(to top, #3b41c5 0%, #a981bb 49%, #ffc8a9 100%)",
    "background-image:linear-gradient(to top, #0fd850 0%, #f9f047 100%)",
    "background-image:linear-gradient(to top, #d5dee7 0%, #ffafbd 0%, #c9ffbf 100%)",
    "background-image:linear-gradient(to top, #65bd60 0%, #5ac1a8 25%, #3ec6ed 50%, #b7ddb7 75%, #fef381 100%)",
    "background-image:linear-gradient(to top, #50cc7f 0%, #f5d100 100%)",
    "background-image:linear-gradient(to top, #df89b5 0%, #bfd9fe 100%)",
    "background-image:linear-gradient(to top, #e14fad 0%, #f9d423 100%)",
    "background-image:linear-gradient(to right, #ec77ab 0%, #7873f5 100%)",
    "background-image:linear-gradient(-225deg, #2CD8D5 0%, #C5C1FF 56%, #FFBAC3 100%)",
    "background-image:linear-gradient(-225deg, #5271C4 0%, #B19FFF 48%, #ECA1FE 100%)",
    "background-image:linear-gradient(-225deg, #FF3CAC 0%, #562B7C 52%, #2B86C5 100%)",
    "background-image:linear-gradient(-225deg, #69EACB 0%, #EACCF8 48%, #6654F1 100%)",
    "background-image:linear-gradient(-225deg, #231557 0%, #44107A 29%, #FF1361 67%, #FFF800 100%)"
];

const CONFIG_FILE = "config.json";
const DEFAULTS = {
    showInGallery: true,
    showToolbarButton: true,
    randomUsesClassic: false,
};

// 官方 openBuiltInPicker 会为该 dialog 设置 data-key，锁屏壁纸图库没有，借此精确区分
const GALLERY_DIALOG_KEY = "dialog-backgroundrandom";
const CATEGORY = "__classic_titleimg__";
const CLASS_TAB = "cti-classic-tab";
const CLASS_CARD = "cti-classic-card";
const CLASS_TOOLBAR = "cti-classic-toolbar";
const TRANSPARENT_PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

// i18n 文件未加载或缺少键时的中文兜底，避免界面出现 undefined
const I18N_FALLBACK = {
    classicTab: "经典图案",
    pickerTitle: "经典题头图（旧版内置样式）",
    pickerHint: "这里是从 v3.7.1 完整保留下来的 74 款 CSS 渐变与纹理，点击即可应用到当前文档的题头图。新版图片图库不受影响。",
    cardLabel: "经典图案",
    toolbarTip: "经典题头图",
    noDocument: "未找到当前文档，请先打开一个文档再选择题头图",
    setGallery: "在新版图库中显示「经典图案」分类",
    setGalleryDesc: "点击题头图上的「内置」按钮后，图库顶部会多出一个「经典图案」分类。官方图片分类与上传流程完全不变。",
    setToolbar: "在题头图工具栏显示经典图案按钮",
    setToolbarDesc: "在题头图悬浮工具栏上增加一个按钮，可以直接打开旧版样式的图案选择器。",
    setRandom: "「随机」按钮使用经典图案",
    setRandomDesc: "开启后，点击题头图上的骰子按钮会从 74 款旧版 CSS 图案中随机选取，而不是随机使用新版图片。",
};

const t = (plugin, key) => plugin.i18n?.[key] ?? I18N_FALLBACK[key] ?? key;

const escapeHtml = (value) => String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/** 优先使用 SiYuan 自带图标，避免自行引入 SVG */
const pickIcon = () => {
    for (const id of ["iconPaintRoller", "iconPaintBucket", "iconTheme", "iconImage"]) {
        if (document.getElementById(id)) {
            return id;
        }
    }
    return "iconImage";
};

module.exports = class ClassicTitleImgPlugin extends Plugin {
    async onload() {
        let saved = null;
        try {
            saved = await this.loadData(CONFIG_FILE);
        } catch (error) {
            console.warn("[classic-titleimg] 读取配置失败，使用默认值", error);
        }
        this.config = Object.assign({}, DEFAULTS, saved && typeof saved === "object" ? saved : {});
        this.iconId = pickIcon();
        this.lastBackgroundEl = null;
        this.pickerDialog = null;

        this.buildSetting();
        this.bindEvents();

        // onload 阶段布局可能尚未就绪，onLayoutReady 会再扫描一次
        this.injectAll();
        this.scanGalleryTabs();
    }

    onLayoutReady() {
        this.injectAll();
    }

    onunload() {
        this.observer?.disconnect();
        if (this.onClickCapture) {
            document.removeEventListener("click", this.onClickCapture, true);
        }
        document.querySelectorAll("." + CLASS_TOOLBAR).forEach(element => element.remove());
        document.querySelectorAll("." + CLASS_TAB).forEach(element => element.remove());
        if (this.pickerDialog?.element?.isConnected) {
            this.pickerDialog.destroy();
        }
        this.pickerDialog = null;
        this.lastBackgroundEl = null;
    }

    buildSetting() {
        this.setting = new Setting({width: "720px", height: "70vh"});
        const addSwitch = (key, titleKey, descKey) => {
            this.setting.addItem({
                title: t(this, titleKey),
                description: t(this, descKey),
                direction: "column",
                createActionElement: () => {
                    const input = document.createElement("input");
                    input.className = "b3-switch fn__flex-center";
                    input.type = "checkbox";
                    input.checked = Boolean(this.config[key]);
                    input.addEventListener("change", () => {
                        this.config[key] = input.checked;
                        void this.saveData(CONFIG_FILE, this.config);
                        this.onConfigChanged(key);
                    });
                    return input;
                },
            });
        };
        addSwitch("showInGallery", "setGallery", "setGalleryDesc");
        addSwitch("showToolbarButton", "setToolbar", "setToolbarDesc");
        addSwitch("randomUsesClassic", "setRandom", "setRandomDesc");
    }

    onConfigChanged(key) {
        if (key === "showToolbarButton") {
            if (this.config[key]) {
                this.injectAll();
            } else {
                document.querySelectorAll("." + CLASS_TOOLBAR).forEach(element => element.remove());
            }
        } else if (key === "showInGallery") {
            if (this.config[key]) {
                this.scanGalleryTabs();
            } else {
                document.querySelectorAll("." + CLASS_TAB).forEach(element => {
                    // 若停留在经典分类，先切回「全部」，避免留下无法返回的空卡片区
                    if (element.classList.contains("b3-chip--current")) {
                        element.parentElement?.querySelector('.b3-chip[data-category="all"]')?.click();
                    }
                    element.remove();
                });
            }
        }
    }

    bindEvents() {
        // 捕获阶段：记录目标编辑器，并在必要时拦截官方的随机按钮
        this.onClickCapture = (event) => {
            const target = event.target;
            if (!(target instanceof Element)) {
                return;
            }
            const backgroundEl = target.closest(".protyle-background");
            if (backgroundEl) {
                this.lastBackgroundEl = backgroundEl;
            }

            if (target.closest("." + CLASS_TOOLBAR)) {
                event.preventDefault();
                event.stopPropagation();
                window.siyuan.menus?.menu?.remove?.();
                this.openPicker(backgroundEl || this.lastBackgroundEl);
                return;
            }

            if (this.config.randomUsesClassic && target.closest('[data-type="random-cover"]')) {
                event.preventDefault();
                event.stopPropagation();
                window.siyuan.menus?.menu?.remove?.();
                const index = Math.floor(Math.random() * CLASSIC_BGS.length);
                this.applyToBackground(index, backgroundEl || this.lastBackgroundEl);
            }
        };
        document.addEventListener("click", this.onClickCapture, true);

        // 编辑器与 dialog 都是动态创建的，统一用 MutationObserver 挂接
        this.observer = new MutationObserver(records => {
            for (const record of records) {
                for (const node of record.addedNodes) {
                    if (!(node instanceof Element)) {
                        continue;
                    }
                    // 编辑过程中 DOM 变化非常频繁，先排除与目标结构无关的节点
                    if (!node.matches(".protyle-background, .b3-cover__tabs") &&
                        !node.querySelector(".protyle-background, .b3-cover__tabs")) {
                        continue;
                    }
                    if (node.matches(".protyle-background")) {
                        this.injectToolbar(node);
                    }
                    node.querySelectorAll?.(".protyle-background").forEach(element => this.injectToolbar(element));
                    this.tryInjectGalleryTab(node);
                }
            }
        });
        this.observer.observe(document.body, {childList: true, subtree: true});
    }

    /** 在题头图悬浮工具栏的「内置」图标后插入一个入口 */
    injectToolbar(backgroundEl) {
        if (!this.config.showToolbarButton) {
            return;
        }
        const icons = backgroundEl.querySelector(".protyle-background__img > .protyle-icons");
        if (!icons || icons.querySelector("." + CLASS_TOOLBAR)) {
            return;
        }
        const button = document.createElement("span");
        button.className = "protyle-icon ariaLabel " + CLASS_TOOLBAR;
        button.setAttribute("data-type", "cti-classic");
        button.setAttribute("aria-label", t(this, "toolbarTip"));
        button.innerHTML = `<svg><use xlink:href="#${this.iconId}"></use></svg>`;
        const anchor = icons.querySelector('[data-type="show-random"]') || icons.querySelector('[data-type="random-cover"]');
        if (anchor) {
            anchor.after(button);
        } else {
            icons.appendChild(button);
        }
    }

    injectAll() {
        if (!this.config.showToolbarButton) {
            return;
        }
        document.querySelectorAll(".protyle-background").forEach(element => this.injectToolbar(element));
    }

    scanGalleryTabs() {
        if (!this.config.showInGallery) {
            return;
        }
        document.querySelectorAll(`[data-key="${GALLERY_DIALOG_KEY}"] .b3-cover__tabs`).forEach(tabs => {
            this.injectGalleryTab(tabs, tabs.closest("[data-key]"));
        });
    }

    tryInjectGalleryTab(node) {
        if (!this.config.showInGallery) {
            return;
        }
        const tabsList = [];
        if (node.matches?.(".b3-cover__tabs")) {
            tabsList.push(node);
        }
        node.querySelectorAll?.(".b3-cover__tabs").forEach(element => tabsList.push(element));
        for (const tabs of tabsList) {
            const dialogEl = tabs.closest("[data-key]");
            if (!dialogEl || dialogEl.dataset.key !== GALLERY_DIALOG_KEY) {
                continue;
            }
            if (!tabs.querySelector("." + CLASS_TAB)) {
                this.injectGalleryTab(tabs, dialogEl);
            }
        }
    }

    injectGalleryTab(tabs, dialogEl) {
        const chip = document.createElement("span");
        chip.className = "b3-chip b3-chip--hover " + CLASS_TAB;
        chip.setAttribute("role", "button");
        chip.setAttribute("tabindex", "0");
        chip.setAttribute("aria-pressed", "false");
        chip.dataset.category = CATEGORY;
        chip.textContent = t(this, "classicTab");
        // 阻止冒泡到官方 body 的 click 监听，否则它会用空分类覆盖我们渲染的卡片
        chip.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();
            this.renderClassicCards(dialogEl, tabs, chip);
        });
        tabs.appendChild(chip);

        const cards = dialogEl.querySelector(".b3-cover__cards");
        if (cards && !cards.dataset.ctiBound) {
            cards.dataset.ctiBound = "1";
            cards.addEventListener("click", event => {
                const card = event.target.closest?.("." + CLASS_CARD);
                if (!card || !cards.contains(card)) {
                    return;
                }
                event.preventDefault();
                event.stopPropagation();
                this.applyToBackground(Number(card.dataset.index), this.resolveBackground(dialogEl));
                this.closeDialog(dialogEl);
            });
        }
    }

    renderClassicCards(dialogEl, tabs, chip) {
        tabs.querySelectorAll(".b3-chip--current").forEach(element => {
            element.classList.remove("b3-chip--current");
            element.setAttribute("aria-pressed", "false");
        });
        chip.classList.add("b3-chip--current");
        chip.setAttribute("aria-pressed", "true");
        const cards = dialogEl.querySelector(".b3-cover__cards");
        if (!cards) {
            return;
        }
        cards.innerHTML = this.buildCardsHtml();
        cards.scrollTop = 0;
    }

    buildCardsHtml() {
        const label = escapeHtml(t(this, "cardLabel"));
        return CLASSIC_BGS.map((css, index) =>
            `<div class="b3-card ${CLASS_CARD}" data-index="${index}" role="button" tabindex="0" aria-label="${label} ${index + 1}" style="height:128px;${escapeHtml(css)}"></div>`
        ).join("");
    }

    /** 独立选择器：复刻 v3.7.1 的 b3-cards 网格 */
    openPicker(backgroundEl) {
        const target = backgroundEl || this.lastBackgroundEl;
        if (!target) {
            showMessage(t(this, "noDocument"), 4000);
            return;
        }
        const dialog = new Dialog({
            title: t(this, "pickerTitle"),
            content: `<div class="cti-picker">
    <div class="b3-label__text">${escapeHtml(t(this, "pickerHint"))}</div>
    <div class="b3-cards cti-cards">${this.buildCardsHtml()}</div>
</div>`,
            width: "912px",
            height: "70vh",
        });
        dialog.element.setAttribute("data-key", "cti-classic-picker");
        this.pickerDialog = dialog;

        const body = dialog.element.querySelector(".b3-dialog__body");
        body.addEventListener("click", event => {
            const card = event.target.closest?.("." + CLASS_CARD);
            if (!card || !body.contains(card)) {
                return;
            }
            event.preventDefault();
            event.stopPropagation();
            this.applyToBackground(Number(card.dataset.index), target);
            dialog.destroy();
        });
        body.addEventListener("keydown", event => {
            if (event.isComposing || (event.key !== "Enter" && event.key !== " ")) {
                return;
            }
            const card = event.target.closest?.("." + CLASS_CARD);
            if (card) {
                event.preventDefault();
                card.click();
            }
        });
    }

    resolveBackground(dialogEl) {
        if (this.lastBackgroundEl?.isConnected) {
            return this.lastBackgroundEl;
        }
        const oid = dialogEl?.dataset?.popoverOid;
        if (oid) {
            const popoverEl = document.querySelector(`.protyle-background[data-node-id="${CSS.escape(oid)}"]`);
            if (popoverEl) {
                return popoverEl;
            }
        }
        return document.querySelector(".protyle-background[data-node-id]");
    }

    /**
     * getAllEditor() 返回的是 Protyle 包装实例，background / block 挂在其 .protyle（IProtyle）上；
     * 部分场景也可能直接给出 IProtyle，这里统一归一化，避免依赖单一形态。
     */
    findEditor(backgroundEl) {
        const entries = (getAllEditor?.() || []).map(item => {
            const scope = item?.protyle || item;
            return {
                background: scope?.background,
                rootID: scope?.block?.rootID,
            };
        });
        return entries.find(entry => entry.background?.element === backgroundEl) ||
            entries.find(entry => entry.background?.element?.contains?.(backgroundEl)) || null;
    }

    /** 与官方 Background.openBuiltInPicker 相同的写入链路 */
    applyToBackground(index, backgroundEl) {
        const css = CLASSIC_BGS[index];
        if (!css) {
            return;
        }
        const target = backgroundEl || this.resolveBackground();
        if (!target) {
            showMessage(t(this, "noDocument"), 4000);
            return;
        }
        const editor = this.findEditor(target);
        if (editor?.background && editor?.rootID) {
            const background = editor.background;
            background.ial = background.ial || {};
            background.ial["title-img"] = css;
            background.render(background.ial, editor.rootID);
            fetchPost("/api/attr/setBlockAttrs", {
                id: editor.rootID,
                attrs: {"title-img": css},
            });
            return;
        }
        // 极端场景（浮窗、特殊标签页）拿不到 Protyle 实例时，退化为直接更新 DOM
        const rootID = target.dataset.nodeId;
        if (!rootID) {
            showMessage(t(this, "noDocument"), 4000);
            return;
        }
        this.applyDom(target, css);
        fetchPost("/api/attr/setBlockAttrs", {id: rootID, attrs: {"title-img": css}});
    }

    applyDom(backgroundEl, css) {
        const img = backgroundEl.querySelector(".protyle-background__img > img");
        if (!img) {
            return;
        }
        img.setAttribute("style", css);
        img.setAttribute("src", TRANSPARENT_PNG);
        img.style.objectPosition = "";
        backgroundEl.querySelector('.protyle-background__action [data-type="random"]')?.classList.add("fn__none");
        backgroundEl.querySelector('[data-type="position"]')?.classList.add("fn__none");
        backgroundEl.querySelector(".protyle-background__img")?.classList.remove("fn__none");
    }

    closeDialog(dialogEl) {
        const instance = (window.siyuan.dialogs || []).find(item => item.element === dialogEl);
        if (instance) {
            instance.destroy();
        } else {
            dialogEl.querySelector(".b3-dialog__close")?.click();
        }
    }
};
