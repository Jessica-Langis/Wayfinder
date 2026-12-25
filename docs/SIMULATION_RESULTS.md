# Simulation results

Produced by `node tools/simulate.js`. "Before" is the app as released after Assignment 02; "After" is Assignment 03. Each person was run with 8 fixed random sequences. These are simulated people with simple tastes: they show the direction and size of the effect, not how a real person will feel about it.

- **Relevance**: chance the first card of the day is one the person takes up.
- **Cards / kinds**: different cards and categories seen.
- **Fewest kinds in 14 days**: the narrowest fortnight.
- **Largest share**: the most-offered category.

| Person | Build | Relevance | Cards | Kinds | Fewest kinds in 14 days | Largest share |
|---|---|---|---|---|---|---|
| Likes making and learning | Before | 31% | 38 | 8.0 | 5.3 | 21% |
| Likes making and learning, last 30 days | Before | 31% | 23 | 7.8 | 5.8 | 24% |
| Likes making and learning | After | 40% | 35 | 7.9 | 4.6 | 23% |
| Likes making and learning, last 30 days | After | 44% | 21 | 7.5 | 5.4 | 27% |
| Likes reading and games | Before | 32% | 36 | 7.9 | 5.1 | 20% |
| Likes reading and games, last 30 days | Before | 33% | 23 | 7.6 | 5.3 | 22% |
| Likes reading and games | After | 40% | 35 | 8.0 | 5.0 | 27% |
| Likes reading and games, last 30 days | After | 41% | 22 | 7.6 | 5.5 | 27% |
| Taste changes on day 46 | Before | 27% | 45 | 8.0 | 4.6 | 20% |
| Taste changes on day 46, after the change | Before | 28% | 28 | 7.9 | 5.0 | 24% |
| Taste changes on day 46 | After | 33% | 47 | 8.0 | 4.4 | 27% |
| Taste changes on day 46, after the change | After | 33% | 30 | 7.9 | 5.0 | 31% |
| Takes anything | Before | 60% | 37 | 8.0 | 5.5 | 21% |
| Takes anything, last 30 days | Before | 60% | 23 | 7.9 | 6.0 | 23% |
| Takes anything | After | 60% | 36 | 8.0 | 4.8 | 25% |
| Takes anything, last 30 days | After | 60% | 23 | 7.8 | 5.0 | 24% |

## Fixed situations (no history; 500 draws each)

| Situation | Before: pool | Before: top three | After: pool | After: top three |
|---|---|---|---|---|
| Winter morning, 30 min | 52 | read 28%, make 19%, play 15% | 51 | read 27%, make 21%, play 15% |
| Winter evening, 3 hrs | 96 | read 27%, nest 22%, build 17% | 92 | read 27%, nest 24%, build 19% |
| Spring afternoon, 1 hr | 80 | read 18%, make 17%, learn 15% | 79 | read 18%, make 17%, learn 15% |
| Summer afternoon, 3 hrs | 93 | wander 17%, read 15%, make 15% | 92 | wander 20%, make 14%, read 14% |
| Summer evening, 30 min | 50 | read 26%, nest 20%, play 13% | 50 | read 26%, nest 20%, play 12% |
| Autumn rain, 90 min | 81 | read 21%, make 18%, build 15% | 81 | read 20%, make 18%, build 16% |
| Autumn after work, 20 min | 19 | read 49%, nest 29%, wander 10% | 19 | read 47%, nest 30%, wander 10% |
| No supplies, 1 hr | 21 | nest 41%, read 41%, wander 7% | 22 | nest 42%, read 40%, wander 8% |
