// Words that make the figure after them a bound, not a value: "all under 0.75", "plus de 7".
export const BOUND_BELOW = /\b(?:under|below|less than|fewer than|at most|up to|sous|moins de|en dessous de|inférieure?s? à)\s*$/iu;
export const BOUND_ABOVE = /\b(?:over|above|more than|at least|beyond|plus de|au-dessus de|au moins|supérieure?s? à)\s*$/iu;
