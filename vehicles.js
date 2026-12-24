/*
  vehicles.js: everything big on the road. Each one has a file of its own; how long and how high it is stands in KINDS
  in run.js, and what the player sees there is what he hits. How a model has to look is explained in things.js.

    looks   in how many ways it is painted        build(look)   makes the model
*/
import { truck } from './truck.js';
import { bus } from './bus.js';
import { rickshaw } from './rickshaw.js';
import { cart } from './cart.js';
import { jeep } from './jeep.js';
import { taxi } from './taxi.js';
import { ramp } from './ramp.js';

export const VEHICLES = {
  truck: { looks: 3, build: truck },
  bus: { looks: 3, build: bus },
  rickshaw: { looks: 2, build: rickshaw },
  cart: { looks: 2, build: cart },
  jeep: { looks: 2, build: jeep },
  taxi: { looks: 2, build: taxi },
  ramp: { looks: 1, build: ramp },
};
