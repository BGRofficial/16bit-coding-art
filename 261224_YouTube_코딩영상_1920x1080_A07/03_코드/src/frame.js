// @ts-check
// 그림 크기를 엔진에 가장 먼저 알린다. 다른 모듈(light.js의 keyLight 등)이 맨 위에서 엔진을 부르기 전에 실행돼야 해서
// main.js·light.js가 이 파일을 맨 처음 import 한다(ES 모듈은 import 순서대로 한 번만 실행된다).
import { setFrame } from './engine/pixelcore.js';
import { W, H } from './period.js';

setFrame(W, H);
