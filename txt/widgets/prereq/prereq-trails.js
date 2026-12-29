/* Prerequisite Trail: the ready-made trails. Each line is one skill:
 *   Name | hours | area | what it is, in one line | what it needs; separated; by semicolons
 * The first line is the goal. Names that recur in other trails are the same skill there
 * (with the same needs), so what is known in one trail is known in the other. */
(function () {
  const T = [
{ id: 'guitar', name: 'Guitar', cat: 'Music', text: `
Play songs with friends | 20 | songs | Start together, keep the groove, follow a singer and end on the same chord | Play a full song from a chord sheet; Play in time with others; Transpose with a capo; Sing while playing; Play a simple solo; Play a ballad fingerpicked; Hear the chord changes
Play a full song from a chord sheet | 10 | songs | Read chords over lyrics and keep going through verse, chorus and bridge without stopping | Smooth chord changes; Strumming patterns; Song structure; Barre chords
Play in time with others | 8 | rhythm | Lock to a drummer or another guitar and recover from a mistake without stopping | Play with a metronome; Strumming patterns; Palm muting
Transpose with a capo | 3 | theory | Move a song into a singer's key and keep the same open shapes | Keys and the major scale; Open chords
Sing while playing | 8 | songs | Keep the strum on autopilot while your voice does something else | Strumming patterns; Smooth chord changes
Play a simple solo | 10 | lead | A short melodic break over a blues progression, with a beginning and an end | Minor pentatonic scale; Bends and vibrato; Twelve-bar blues
Play a ballad fingerpicked | 6 | songs | One whole song with a picking pattern instead of a strum | Fingerpicking pattern; Song structure
Hear the chord changes | 6 | ear | Tell by ear when the chord changes and whether it moves to the IV or the V | Keys and the major scale; Open chords
Smooth chord changes | 12 | technique | Switch between any two open chords within one beat | Open chords; Fretting cleanly
Strumming patterns | 8 | rhythm | Down-up patterns in 4/4 and 3/4 with accents and muted strums | Counting beats; Holding a pick
Song structure | 2 | theory | Intro, verse, chorus, bridge and outro, and knowing where you are in a song | Counting beats
Play with a metronome | 5 | rhythm | Steady eighth notes from 60 to 120 beats per minute | Counting beats
Keys and the major scale | 5 | theory | The whole and half steps of a major scale and which chords belong to a key | Notes on the fretboard
Open chords | 10 | technique | C, A, G, E, D, Am, Em and Dm in first position with every string ringing | Fretting cleanly; Reading chord diagrams
Barre chords | 15 | technique | The F and B minor shapes, one finger pressing across all strings | Open chords; Finger independence
Fretting cleanly | 6 | technique | Fingertips just behind the fret, thumb behind the neck, no buzzing | Holding the guitar; Finger independence
Reading chord diagrams | 1 | theory | Strings, frets, finger numbers, X and O in a chord box |
Counting beats | 2 | rhythm | Count 1-and-2-and, feel the downbeat and tap a steady foot |
Holding a pick | 1 | technique | Grip it between thumb and index, a little tip showing, strum from the wrist |
Holding the guitar | 1 | basics | Sitting and standing posture, strap height and relaxed shoulders | Parts of the guitar
Parts of the guitar | 0.5 | basics | Headstock, tuners, nut, frets, neck, body, bridge and sound hole or pickups |
Tuning by ear and app | 2 | basics | Standard tuning E A D G B E with a tuner, then by the fifth-fret method | Parts of the guitar
Finger independence | 4 | technique | Spider exercises 1-2-3-4 across the strings to wake up the weak fingers | Holding the guitar
Notes on the fretboard | 5 | theory | Name any note on the low E and A strings from the open strings and the 12th fret | Tuning by ear and app
Minor pentatonic scale | 5 | lead | The first box shape, up and down with alternate picking | Alternate picking; Reading tabs
Bends and vibrato | 6 | lead | Bend a string up a whole step in tune and add a steady vibrato | Fretting cleanly
Twelve-bar blues | 3 | theory | The I–IV–V pattern over twelve bars, in A and in E | Counting beats; Seventh chord shapes
Seventh chord shapes | 3 | technique | A7, D7, E7 and G7, then major and minor sevenths | Open chords
Power chords | 3 | technique | Root-fifth shapes moved along the E and A strings | Fretting cleanly; Notes on the fretboard
Palm muting | 2 | technique | Rest the edge of the picking hand on the bridge for a tight, chugging sound | Power chords; Holding a pick
Alternate picking | 4 | technique | Strict down-up picking on single strings, slow and then faster | Holding a pick
Reading tabs | 1 | theory | Six lines for strings, numbers for frets, and the marks for slides, bends and hammer-ons |
Fingerpicking pattern | 8 | technique | Thumb on the bass, fingers on the top strings in a steady Travis pattern | Open chords; Finger independence
` },
{ id: 'piano', name: 'Piano', cat: 'Music', text: `
Play a piece for an audience | 15 | pieces | Perform a two-page piece from memory with dynamics, and keep going through a slip | Play a simple classical piece; Play with dynamics; Memorize a piece; Play from a lead sheet; Using the pedal
Play a simple classical piece | 20 | pieces | A minuet or an easy Bach prelude, both hands, at a steady tempo | Hands together; Read the grand staff; Key signatures; Practice routine; Scales hands together
Play from a lead sheet | 10 | pieces | Melody in the right hand, chords from the symbols in the left | Chord symbols; Hands together; Sight-reading; Improvise a short intro
Memorize a piece | 6 | pieces | Learn it in sections, know its harmony and start from any bar | Chord progressions; Hands together
Play with dynamics | 5 | expression | Soft, loud, crescendo and accents that a listener can actually hear | Touch and tone; Read the grand staff
Using the pedal | 3 | expression | Legato pedaling: press just after the new chord, lift to clear the blur | Hands together; Chord progressions
Improvise a short intro | 4 | expression | Make up four bars over the song's chords before the melody starts | Chord progressions; Scales hands together
Hands together | 15 | technique | Two independent lines, slowly at first, then up to tempo | Right-hand melody; Left-hand patterns; Count rhythms
Right-hand melody | 4 | technique | A five-finger tune with good fingering and a smooth legato | Five-finger position; Find notes on the keyboard
Left-hand patterns | 5 | technique | Block chords, broken chords and a simple Alberti bass | Triads; Five-finger position
Five-finger position | 2 | technique | Curved fingers, finger numbers 1 to 5, one finger per key | Posture at the bench
Posture at the bench | 1 | basics | Bench height and distance, loose wrists and feet flat on the floor |
Find notes on the keyboard | 1 | basics | Groups of two and three black keys, middle C and every white key's name |
Read the grand staff | 8 | reading | Treble and bass clef notes, with ledger lines two above and below | Find notes on the keyboard; Note names
Note names | 1 | reading | The musical alphabet A to G and how it repeats in octaves |
Count rhythms | 4 | reading | Whole to eighth notes, rests and dotted notes, counted aloud | Time signatures
Time signatures | 1 | reading | 4/4, 3/4, 2/4 and 6/8, and what the two numbers mean |
Sharps and flats | 1 | reading | Black keys as sharps and flats, naturals, and two names for one key | Find notes on the keyboard
Major scales | 6 | technique | C, G, D and F with the thumb tucked under, each hand alone | Five-finger position; Sharps and flats
Scales hands together | 6 | technique | Two octaves with both hands, fingering that crosses at the same moment | Major scales; Hands together
Key signatures | 3 | reading | Read the sharps and flats at the start of a line and keep them all the way through | Major scales; Read the grand staff
Triads | 3 | harmony | Root, third and fifth; major and minor; built on any key | Major scales
Seventh chords | 3 | harmony | Dominant, major and minor sevenths in root position | Triads
Chord symbols | 2 | harmony | C, Am, F/C and G7 on a lead sheet, and how to voice them | Triads; Seventh chords
Inversions | 4 | harmony | First and second inversions for smooth moves between chords | Triads
Chord progressions | 4 | harmony | I–IV–V–I and I–V–vi–IV in common keys, played with inversions | Inversions; Key signatures
Touch and tone | 4 | expression | Weight from the arm, legato and staccato, an even sound | Five-finger position
Practice routine | 2 | basics | Slow practice, small sections, a metronome and a short log | Count rhythms
Sight-reading | 10 | reading | Read a new easy piece through without stopping | Read the grand staff; Count rhythms; Key signatures
` },
{ id: 'calculus', name: 'Algebra to calculus', cat: 'Math & code', text: `
Single-variable calculus | 10 | calculus | Use derivatives and integrals together to model change | Fundamental theorem of calculus; Applications of derivatives
Fundamental theorem of calculus | 6 | calculus | Why adding up a rate gives the total change, and how antiderivatives evaluate integrals | Definite integrals; Antiderivatives
Definite integrals | 8 | calculus | Area under a curve as the limit of Riemann sums | Riemann sums; Limits
Riemann sums | 4 | calculus | Approximate an area with thin rectangles and add them up | Sigma notation; Area of basic shapes
Antiderivatives | 6 | calculus | Run differentiation backward, plus the constant of integration | Differentiation rules
Applications of derivatives | 8 | calculus | Rates of change, maxima and minima, and sketching curves | Differentiation rules; Quadratic equations
Differentiation rules | 10 | calculus | The power, product, quotient and chain rules | Derivatives of common functions; Function composition
Derivatives of common functions | 4 | calculus | Derivatives of polynomials, e^x, ln x, sine and cosine | Derivatives; Logarithms; Trig identities; Polynomials
Derivatives | 8 | calculus | The slope of a curve at a point as the limit of secant slopes | Limits; Slope of a line
Limits | 8 | calculus | What a function approaches near a point; one-sided limits and continuity | Functions and graphs; Inequalities and absolute value
Sigma notation | 2 | precalculus | Write and evaluate sums with Σ, an index and bounds | Sequences and series
Sequences and series | 4 | precalculus | Arithmetic and geometric sequences and their sums | Linear equations; Exponents and roots
Function composition | 3 | precalculus | f(g(x)), inside and outside functions, and inverses | Functions and graphs
Exponential functions | 4 | precalculus | Growth and decay, and the number e | Exponents and roots; Functions and graphs
Logarithms | 4 | precalculus | The inverse of an exponential; log rules; solving for an exponent | Exponential functions; Function composition
Trigonometry basics | 6 | precalculus | Sine, cosine and tangent in right triangles and on the unit circle | Right triangles and Pythagoras; Functions and graphs
Trig identities | 4 | precalculus | sin² + cos² = 1, angle sums and radians | Trigonometry basics
Functions and graphs | 6 | algebra | Domain, range, f(x) notation and the shapes of common graphs | Graphing on the coordinate plane; Linear equations
Inequalities and absolute value | 4 | algebra | Solve and graph inequalities, and absolute value as a distance | Linear equations
Quadratic equations | 6 | algebra | Factoring, completing the square and the quadratic formula | Polynomials; Linear equations
Polynomials | 5 | algebra | Add, multiply and factor polynomials | Exponents and roots; Variables and expressions
Linear equations | 5 | algebra | Solve for x with balanced steps, x on both sides included | Variables and expressions
Slope of a line | 2 | algebra | Rise over run; parallel and perpendicular slopes | Graphing on the coordinate plane; Fractions and decimals
Graphing on the coordinate plane | 2 | algebra | Plot points (x, y) and read a graph | Negative numbers
Exponents and roots | 4 | algebra | Laws of exponents, negative and fractional powers, square roots | Variables and expressions
Variables and expressions | 3 | algebra | Letters for numbers, combining like terms, distributing | Order of operations; Negative numbers
Right triangles and Pythagoras | 2 | geometry | a² + b² = c² and similar triangles | Exponents and roots
Area of basic shapes | 2 | geometry | Rectangles, triangles, circles and trapezoids | Fractions and decimals
Order of operations | 1 | arithmetic | Parentheses, exponents, multiplying and dividing, adding and subtracting |
Negative numbers | 2 | arithmetic | Add, subtract, multiply and divide with signs on a number line |
Fractions and decimals | 4 | arithmetic | Common denominators, multiplying and dividing fractions, converting to decimals |
` },
{ id: 'stats', name: 'Statistics', cat: 'Math & code', text: `
Run and report a simple study | 12 | inference | Ask a question, collect data, test it, and write what it does and does not show | Hypothesis tests; Confidence intervals; Study design; Linear regression; Communicate uncertainty; Comparing two groups; Chi-square test
Hypothesis tests | 8 | inference | Null and alternative, p-values, and what a significance level means | Sampling distributions; Normal distribution
Confidence intervals | 6 | inference | A range of plausible values, and how sample size narrows it | Sampling distributions; Standard deviation
Comparing two groups | 5 | inference | Two-sample t-tests and differences of proportions | Hypothesis tests
Chi-square test | 3 | inference | Test whether two categorical variables are related | Hypothesis tests; Two-way tables
Communicate uncertainty | 3 | inference | Report effects with intervals and say plainly what might be wrong | Confidence intervals; Charts that don't mislead
Sampling distributions | 6 | inference | How a statistic varies from sample to sample; the central limit theorem | Normal distribution; Random sampling
Normal distribution | 4 | probability | The bell curve, z-scores and the 68–95–99.7 rule | Standard deviation; Probability distributions
Probability distributions | 5 | probability | Random variables, expected value and binomial counts | Basic probability; Conditional probability; Mean, median and mode
Basic probability | 4 | probability | Outcomes, events, and the rules for and, or and not | Fractions and decimals; Counting arrangements
Conditional probability | 4 | probability | Probability given something, independence, and Bayes' rule with a table | Basic probability; Two-way tables
Counting arrangements | 3 | probability | Permutations and combinations | Order of operations
Study design | 5 | data | Experiments versus observation; controls, randomization and blinding | Random sampling; Confounding
Random sampling | 2 | data | Why random beats convenient, and the bias of who answers | Populations and samples
Populations and samples | 1 | data | A parameter versus a statistic; what a sample stands for |
Types of data | 1 | data | Categorical or numeric, discrete or continuous | Populations and samples
Two-way tables | 2 | data | Counts by two categories, with row and column percentages | Types of data; Fractions and decimals
Scatter plots | 1 | data | Two variables, one point per case; spotting patterns and outliers | Graphing on the coordinate plane
Confounding | 2 | relations | When a third factor drives both; correlation is not causation | Correlation
Correlation | 3 | relations | The strength and direction of a straight-line relationship | Scatter plots; Standard deviation
Linear regression | 6 | relations | The least-squares line, slope as an effect, and residuals | Correlation; Slope of a line
Mean, median and mode | 2 | describe | The centers of a data set, and which one to report | Fractions and decimals
Standard deviation | 3 | describe | Spread around the mean; variance; why the differences are squared | Mean, median and mode; Exponents and roots
Percentiles and box plots | 2 | describe | Quartiles, the interquartile range and the five-number summary | Mean, median and mode
Histograms | 2 | describe | Bins, shape, skew and modes | Types of data
Charts that don't mislead | 2 | describe | Honest axes, the right chart for the data, and no 3D pies | Histograms; Percentiles and box plots
Slope of a line | 2 | algebra | Rise over run; parallel and perpendicular slopes | Graphing on the coordinate plane; Fractions and decimals
Graphing on the coordinate plane | 2 | algebra | Plot points (x, y) and read a graph | Negative numbers
Exponents and roots | 4 | algebra | Laws of exponents, negative and fractional powers, square roots | Variables and expressions
Variables and expressions | 3 | algebra | Letters for numbers, combining like terms, distributing | Order of operations; Negative numbers
Order of operations | 1 | arithmetic | Parentheses, exponents, multiplying and dividing, adding and subtracting |
Negative numbers | 2 | arithmetic | Add, subtract, multiply and divide with signs on a number line |
Fractions and decimals | 4 | arithmetic | Common denominators, multiplying and dividing fractions, converting to decimals |
` },
{ id: 'web', name: 'Web development', cat: 'Math & code', text: `
Publish a small web app | 10 | ship | A page with a form that saves data, online at its own address | Deploy a site; Fetch data from an API; Forms and validation; A small backend; Responsive layout; Security basics; Debugging approach
Deploy a site | 3 | ship | Put the files on a static host, point a domain at it, serve it over HTTPS | Git basics; How the web works
Git basics | 4 | tools | Commit, branch, merge and push to a remote | Using the command line
Using the command line | 3 | tools | Move between folders, list, copy, run programs and read the errors |
A code editor | 1 | tools | Open a folder, save, search, format and preview |
Browser dev tools | 3 | tools | Inspect elements, read the console, watch requests, set breakpoints | JavaScript basics; HTML structure
Debugging approach | 3 | tools | Reproduce, narrow it down, read the stack trace, change one thing at a time | Browser dev tools
How the web works | 2 | basics | Browsers, servers, URLs, DNS, and HTTP requests and responses |
HTTP methods and status codes | 2 | basics | GET, POST, PUT and DELETE; 200, 404 and 500, and what they tell you | How the web works
HTML structure | 4 | html | Headings, paragraphs, lists, links, images and semantic sections | How the web works; A code editor
Images and media | 2 | html | Sizes, formats, lazy loading and responsive images | HTML structure
Accessibility basics | 3 | html | Labels, alt text, contrast, keyboard use and landmarks | HTML structure; CSS basics
Forms and validation | 4 | html | Inputs, labels, required fields and helpful error messages | Events; Accessibility basics
CSS basics | 5 | css | Selectors, the cascade, colors, fonts and the box model | HTML structure
Flexbox and grid | 5 | css | Rows, columns and galleries without floats | CSS basics
Responsive layout | 4 | css | Media queries, fluid sizes and testing on a real phone | Flexbox and grid; Images and media
JavaScript basics | 8 | js | Variables, types, conditions, loops and functions | A code editor
Functions as values | 3 | js | Callbacks, arrow functions and closures | JavaScript basics
Arrays and objects | 4 | js | Lists and records; map, filter and find | JavaScript basics
JSON | 1 | js | Data as text: parse and stringify | Arrays and objects
The DOM | 5 | js | Find elements, change text and classes, create nodes | JavaScript basics; HTML structure
Events | 3 | js | Clicks, input and submit; preventDefault; delegation | The DOM; Functions as values
Promises and async | 5 | js | Wait for slow work with async and await, and handle failure | Functions as values
Fetch data from an API | 4 | js | Call fetch, read the JSON, show loading and error states | Promises and async; JSON; The DOM; HTTP methods and status codes; Browser dev tools
Node.js basics | 4 | server | Run JavaScript outside the browser; modules and npm | JavaScript basics; Using the command line
Storing data | 4 | server | Save records in a file or in SQLite and read them back | Node.js basics; Arrays and objects
A small backend | 8 | server | A Node server with routes that read and write data | Node.js basics; HTTP methods and status codes; JSON; Storing data
Security basics | 3 | server | Escape user input, never trust the client, keep secrets out of the repository | Forms and validation; A small backend
` },
{ id: 'python', name: 'Python', cat: 'Math & code', text: `
Automate a real task with Python | 10 | projects | A script that saves you time every week: files in, report out, on a schedule | Work with files; Use a library from PyPI; Handle errors; Scheduling a script; Write tests; Git basics; Process text reports; HTTP requests
Scheduling a script | 1 | projects | Run it daily with cron or Task Scheduler | Command-line scripts
Command-line scripts | 3 | projects | argparse, exit codes and output that helps | Modules and imports; Handle errors
Process text reports | 3 | projects | Pull names, dates and numbers out of messy text into a clean table | Regular expressions; CSV files; Dates and times; Comprehensions
Install Python | 1 | setup | Install it, run python and pip, and know which version you have | Using the command line
Using the command line | 3 | tools | Move between folders, list, copy, run programs and read the errors |
Git basics | 4 | tools | Commit, branch, merge and push to a remote | Using the command line
Run a script | 1 | setup | Write a .py file and run it; the REPL for trying things out | Install Python
Virtual environments | 2 | setup | One venv per project and a requirements.txt | Install Python; Modules and imports
Variables and types | 2 | basics | Numbers, strings, booleans and None, and converting between them | Run a script
Strings | 3 | basics | Slicing, string methods and f-strings | Variables and types
Conditions | 2 | basics | if, elif and else, comparisons and boolean logic | Variables and types
Loops | 3 | basics | for over a range or a list, while, break and continue | Conditions; Lists
Functions | 4 | basics | def, parameters, return values, defaults and scope | Loops
Handle errors | 3 | basics | try, except and finally, and raising your own errors | Functions
Lists | 3 | data | Indexing, slicing, append, sort and nested lists | Variables and types
Dictionaries | 3 | data | Key-value lookups, counting with a dict, .get and .items | Lists
Tuples and sets | 2 | data | Fixed records and collections of unique members | Lists
Comprehensions | 2 | data | Build lists and dicts in one readable line | Loops; Dictionaries; Tuples and sets
Regular expressions | 3 | data | Find and pull out patterns in text | Strings
Modules and imports | 2 | structure | Split code into files and import from the standard library | Functions
Classes | 5 | structure | Objects with data and methods; __init__ and self | Functions; Dictionaries
Use a library from PyPI | 2 | structure | pip install, read the docs, import it and use it | Virtual environments; Classes
Work with files | 3 | files | open, read, write, with-blocks and pathlib | Strings; Handle errors; Modules and imports
Reading and writing JSON | 1 | files | json.load and json.dump to and from dicts | Work with files; Dictionaries
CSV files | 2 | files | Read and write rows with the csv module | Work with files; Lists
Dates and times | 2 | files | datetime, timedelta, formatting and time zones | Modules and imports
HTTP requests | 2 | files | Call a web API with requests and read the JSON it returns | Use a library from PyPI; Reading and writing JSON
Debugging | 3 | quality | Read a traceback, print what matters, step through with a debugger | Run a script; Functions
Write tests | 4 | quality | pytest, asserts, and testing one function at a time | Functions; Use a library from PyPI; Debugging
` },
{ id: 'ml', name: 'Machine learning basics', cat: 'Math & code', text: `
Train and evaluate a model on real data | 12 | practice | From a raw table to a model with honest test results and a short write-up | Model evaluation; Feature engineering; Avoiding leakage; Tree models; Explain a model's errors
Explain a model's errors | 2 | practice | Look at the worst predictions and what they have in common | Classification metrics; Plotting data
Jupyter notebooks | 1 | tools | Cells, running them in order, and restarting clean |
Python for data | 10 | tools | Comfortable with functions, lists, dicts and reading other people's code | Jupyter notebooks
NumPy arrays | 4 | tools | Vectorized math, shapes and broadcasting | Python for data
pandas DataFrames | 6 | tools | Load CSVs; select, filter, group and join tables | NumPy arrays
Plotting data | 3 | tools | Histograms, scatter plots and line charts with matplotlib | pandas DataFrames
scikit-learn workflow | 3 | tools | fit, predict, pipelines and transformers | NumPy arrays; Linear models
Vectors and matrices | 5 | math | Dot products, matrix multiplication and shapes |
Derivatives intuition | 3 | math | A derivative as the slope that says which way to step |
Mean and variance | 2 | math | The center and the spread of a column |
Probability basics | 3 | math | Events, conditional probability and likelihood |
Loss functions | 2 | math | Squared error and cross-entropy: one number for how wrong | Mean and variance
Gradient descent | 4 | math | Step downhill on the loss; learning rates too big and too small | Derivatives intuition; Loss functions
Cleaning data | 4 | data | Missing values, duplicates, wrong types and outliers | pandas DataFrames; Plotting data
Feature scaling | 1 | data | Standardize and normalize columns | Mean and variance; pandas DataFrames
Feature engineering | 4 | data | Encode categories, combine columns, turn dates into features | Cleaning data; Feature scaling
Linear models | 4 | models | Fit a line or a plane by minimizing squared error | Vectors and matrices; Loss functions
Logistic regression | 4 | models | Predict a probability for yes or no with the sigmoid | Linear models; Probability basics; Gradient descent
k-nearest neighbors | 2 | models | Predict from the closest examples, and why scale matters | Feature scaling
Tree models | 4 | models | Decision trees, random forests and gradient boosting | Overfitting; Classification metrics; scikit-learn workflow
Train/test split | 1 | method | Hold back data the model never sees while it learns | pandas DataFrames
Cross-validation | 2 | method | Rotate the held-out part for a steadier estimate | Train/test split
Overfitting | 3 | method | When a model memorizes; the tradeoff between bias and variance | Train/test split; Linear models
Regularization | 2 | method | Penalize large weights so the model generalizes | Overfitting; Loss functions
Classification metrics | 3 | method | Accuracy, precision, recall, ROC curves and the confusion matrix | Logistic regression; Train/test split
Model evaluation | 3 | method | Pick the right metric, beat a baseline, cross-validate | Cross-validation; Classification metrics; Regularization; k-nearest neighbors; scikit-learn workflow
Avoiding leakage | 2 | method | Keep the future and the target out of the features | Train/test split; Feature engineering
` },
{ id: 'bread', name: 'Bread', cat: 'Kitchen', text: `
Bake a crusty country loaf | 4 | bake | An open crumb, a crackling crust and a loaf that holds its shape | Shaping a boule; Baking with steam; Bulk fermentation; Scoring; Cooling before slicing; A preferment (poolish); Troubleshooting a loaf
Troubleshooting a loaf | 2 | bake | Read a flat, dense or pale loaf and know what to change next time | Reading the dough; Judging doneness
Measuring by weight | 0.5 | basics | Use a scale in grams and tare between ingredients |
Baker's percentages | 1 | basics | Every ingredient as a share of the flour's weight | Measuring by weight
Water temperature | 0.5 | basics | Aim for a dough near 76 °F by adjusting the water |
Kinds of flour | 1 | ingredients | Bread flour, all-purpose, whole wheat and rye: protein and thirst |
Yeast | 1 | ingredients | Instant, active dry and fresh; how much, and how to wake it |
Salt and its job | 0.5 | ingredients | Flavor, a stronger gluten, and a slower yeast |
Mixing a dough | 1 | dough | Combine flour, water, salt and yeast until no dry bits are left | Baker's percentages; Kinds of flour; Yeast; Salt and its job; Water temperature
Autolyse | 0.5 | dough | Rest flour and water before the salt so gluten starts on its own | Mixing a dough
Kneading | 2 | dough | Slap and fold or push and turn until the dough is smooth and springs back | Mixing a dough
Windowpane test | 0.5 | dough | Stretch a piece thin enough to see light through it | Kneading
Stretch and fold | 1 | dough | Build strength gently during the first rise | Autolyse; Kneading
A preferment (poolish) | 1 | fermentation | Ferment part of the flour overnight for a deeper flavor | Yeast; Baker's percentages
Reading the dough | 3 | fermentation | Judge rise by volume, bubbles, jiggle and the poke test, not by the clock | Windowpane test
Bulk fermentation | 3 | fermentation | Let the dough rise until airy, domed and about three quarters bigger | Stretch and fold; Reading the dough
Cold retard | 1 | fermentation | Slow the final rise in the fridge overnight for flavor and easy scoring | Proofing in a basket
Using a bench scraper | 0.5 | tools | Lift, turn and divide sticky dough without tearing it |
Using a lame | 0.5 | tools | Hold the blade lightly and cut in one quick move |
Pre-shaping | 1 | shaping | Round the dough loosely and let it relax on the bench | Bulk fermentation; Using a bench scraper
Shaping a boule | 2 | shaping | Build surface tension into a tight round | Pre-shaping
Proofing in a basket | 1 | shaping | The final rise in a floured banneton, seam up | Shaping a boule
Scoring | 1 | shaping | A confident slash at a shallow angle that guides the rise | Cold retard; Using a lame
Preheating a Dutch oven | 0.5 | oven | Heat the empty pot for 45 minutes so the loaf springs at once |
Oven spring | 1 | oven | Why a well-proofed, well-shaped loaf jumps in its first minutes | Proofing in a basket
Baking with steam | 1 | oven | Lid on for the first 20 minutes, then off to brown | Preheating a Dutch oven; Oven spring
Judging doneness | 0.5 | oven | A deep brown crust, a hollow knock, 205 °F inside | Baking with steam
Cooling before slicing | 0.5 | oven | An hour on a rack so the crumb sets | Judging doneness
` },
{ id: 'knife', name: 'Knife skills to a dinner', cat: 'Kitchen', text: `
Cook a three-course dinner for four | 6 | dinner | Starter, main and dessert, each ready on time and served hot | Plan the timing of a meal; Plate a main course; A soup starter; Dress a salad; A simple dessert
Plan the timing of a meal | 2 | dinner | Work backward from serving time and make what you can ahead | Mise en place
Plate a main course | 1 | dinner | Protein, starch, vegetable and sauce, arranged with care | Make a pan sauce; Roast vegetables; Cook rice or grains
A soup starter | 2 | dinner | Sweat the aromatics, simmer, blend smooth and season | Dicing an onion; Sautéing; Salting to taste
Dress a salad | 0.5 | dinner | Dry leaves, dressing at the last moment, tossed by hand | Make a vinaigrette; Slicing
A simple dessert | 2 | dinner | A fruit crisp or a chocolate mousse made ahead | Measuring for baking; Whipping cream
Choosing a chef's knife | 0.5 | knife | An 8-inch blade that fits your hand; carbon steel or stainless |
Holding the knife | 0.5 | knife | A pinch grip on the blade, a claw grip on the food | Choosing a chef's knife
A stable cutting board | 0.5 | knife | A damp towel underneath so it never slides |
Knife safety | 0.5 | knife | Dry hands, a clear board, and never catching a falling knife | A stable cutting board
Honing and sharpening | 1 | knife | Hone to straighten the edge, sharpen on a stone to restore it | Choosing a chef's knife
The rocking cut | 1 | knife | Tip down, rock the heel through herbs and garlic | Holding the knife; Knife safety
Slicing | 1 | knife | Even slices with long, smooth strokes | Holding the knife; Knife safety; Honing and sharpening
Dicing an onion | 1 | knife | Halve it, cut toward the root, then across for an even dice | Slicing; The rocking cut
Mincing garlic and herbs | 0.5 | knife | Fine, even pieces without bruising | The rocking cut
Julienne and batonnet | 1 | knife | Matchsticks and sticks that cook evenly | Slicing
Cleaning as you go | 0.5 | kitchen | Wipe the board, wash the knife, keep a bowl for scraps |
Mise en place | 1 | kitchen | Everything cut, measured and in bowls before the heat goes on | Dicing an onion; Mincing garlic and herbs; Cleaning as you go
Measuring for baking | 0.5 | kitchen | Level cups or a scale, and why baking forgives less |
Whipping cream | 0.5 | kitchen | Soft to stiff peaks without turning it into butter |
Heat control | 2 | heat | Know low, medium and high on your stove, and preheat the pan |
Using a thermometer | 0.5 | heat | Read doneness by temperature, and let meat rest |
Sautéing | 1 | heat | Small pieces, a hot pan, keep them moving | Heat control; Mise en place
Pan-sear a steak or fish | 2 | heat | A dry surface, a hot pan, and no moving it until it lets go | Heat control; Using a thermometer
Roast vegetables | 1 | heat | Even pieces, oil and salt, a hot oven and room on the tray | Julienne and batonnet; Heat control
Cook rice or grains | 1 | heat | The right ratio, a gentle simmer, a rest with the lid on | Heat control
Salting to taste | 1 | flavor | Salt in stages and taste as you go |
Acid and balance | 1 | flavor | A squeeze of lemon or a dash of vinegar to brighten a dish | Salting to taste
Make a vinaigrette | 0.5 | flavor | Three parts oil to one part acid, held together with mustard | Acid and balance
Make a pan sauce | 1 | flavor | Deglaze the browned bits, reduce, swirl in butter | Pan-sear a steak or fish; Acid and balance; Mincing garlic and herbs
` },
{ id: 'sourdough', name: 'Sourdough', cat: 'Kitchen', text: `
Bake an open-crumb sourdough loaf | 4 | bake | A tangy loaf with an open crumb and an ear on the crust | Score for an ear; Bake in a covered pot; Shape with tension; Read the crumb; Adjust the sourness
Read the crumb | 1 | bake | Tell from the inside whether to ferment longer, shorter, or shape tighter | Let it cool fully
Let it cool fully | 0.5 | bake | Wait at least an hour so the crumb sets | Bake in a covered pot
Bake in a covered pot | 1 | bake | 20 minutes covered at 475 °F, then uncovered until deeply browned | Preheating a Dutch oven; Score for an ear
Score for an ear | 1 | bake | A shallow, angled cut along one side that peels open in the oven | Using a lame; Poke test
Adjust the sourness | 1 | flavor | More tang from a stiff levain and a long cold proof; less from a young levain | Build a levain; Overnight cold proof
Measuring by weight | 0.5 | basics | Use a scale in grams and tare between ingredients |
Baker's percentages | 1 | basics | Every ingredient as a share of the flour's weight | Measuring by weight
Flour for starters | 0.5 | starter | Whole wheat or rye to get it going, then the flour you bake with |
Feeding ratios | 0.5 | starter | 1:1:1 and 1:5:5 by weight, and how they change the timing | Baker's percentages
Make a starter from scratch | 3 | starter | Flour and water fed daily for one to two weeks until it doubles reliably | Flour for starters; Feeding ratios
Reading a starter's peak | 1 | starter | A domed top, bubbles all through, a pleasant sour smell | Make a starter from scratch
Keeping a starter | 0.5 | starter | Storing it in the fridge, refreshing it, rescuing a neglected one | Make a starter from scratch
Build a levain | 1 | starter | A small portion fed the night before and used at its peak | Reading a starter's peak; Keeping a starter
Hydration | 1 | dough | Water as a percent of the flour; what 70 and 80 percent feel like | Baker's percentages
Mix and autolyse | 1 | dough | Rest the flour and water, then add the levain and the salt | Build a levain; Hydration
Using a bench scraper | 0.5 | tools | Lift, turn and divide sticky dough without tearing it |
Using a lame | 0.5 | tools | Hold the blade lightly and cut in one quick move |
Preheating a Dutch oven | 0.5 | oven | Heat the empty pot for 45 minutes so the loaf springs at once |
Wet dough handling | 2 | dough | Wet hands, quick touches, and a scraper instead of extra flour | Hydration; Using a bench scraper
Coil folds | 1 | dough | Lift from the middle and let the dough fold under itself | Wet dough handling
Lamination | 1 | dough | Stretch the dough thin on the counter and fold it up for strength and add-ins | Wet dough handling
Dough temperature | 1 | fermentation | The temperature you aim for, and how warmth speeds everything up |
Sourdough bulk ferment | 4 | fermentation | A long rise judged by volume, bubbles and jiggle | Coil folds; Lamination; Dough temperature; Mix and autolyse
Aliquot jar | 0.5 | fermentation | A small sample in a straight jar that shows how much the dough has risen |
Judge the end of bulk | 2 | fermentation | Stop at the right moment: too early is tight, too late is slack | Sourdough bulk ferment; Aliquot jar
Divide and pre-shape | 1 | shaping | Cut cleanly, round loosely, rest 20 to 30 minutes | Judge the end of bulk; Using a bench scraper
Shape with tension | 2 | shaping | A batard or a boule with a taut skin and a sealed seam | Divide and pre-shape
Banneton care | 0.5 | shaping | Dust with rice flour; dry and clean the basket |
Overnight cold proof | 1 | fermentation | 8 to 16 hours in the fridge for flavor and a firm dough to score | Shape with tension; Banneton care
Poke test | 0.5 | fermentation | A gentle press that springs back slowly means it is ready | Overnight cold proof
` },
{ id: 'drawing', name: 'Drawing', cat: 'Art', text: `
Draw a scene from life | 10 | practice | A finished drawing of a room or a street, in proportion, with light and depth | Two-point perspective; Value and shading; Thumbnail sketches; Sketching quickly from life; Drawing people in a scene; Still life; Texture; Atmospheric perspective
Still life | 4 | practice | A few objects in proportion, with light and shadow | Measuring proportions; Light and form shadow; Negative space
Sketching quickly from life | 4 | practice | A sketchbook habit: cafés, parks and trains, ten minutes at a time | Gesture drawing; Contour drawing
Holding the pencil | 0.5 | basics | Overhand for long lines, tripod for detail, drawing from the shoulder |
Pencils and paper | 0.5 | basics | Hard and soft leads, paper tooth, erasers that lift |
Drawing straight lines and ellipses | 2 | basics | Ghost the motion, then commit; loose ellipses from the arm | Holding the pencil
Basic shapes | 2 | form | See objects as boxes, cylinders, spheres and cones | Drawing straight lines and ellipses
Contour drawing | 2 | seeing | Follow the edge slowly with your eye and the pencil together | Holding the pencil
Negative space | 1 | seeing | Draw the shapes between things to check the things | Contour drawing
Measuring proportions | 2 | seeing | Sight with a pencil at arm's length and compare angles | Contour drawing
Seeing values | 1 | light | Squint to see masses of light and dark instead of lines |
Value scale | 1 | light | Nine even steps from white to black | Seeing values; Pencils and paper
Edges | 1 | light | Hard, soft and lost edges, and where each one belongs | Seeing values
Light and form shadow | 2 | light | Light side, core shadow, reflected light and cast shadow on a sphere | Value scale; Basic shapes
Hatching and cross-hatching | 2 | light | Build tone with lines that follow the form | Value scale; Holding the pencil
Value and shading | 4 | light | Render objects with a full range of values and both kinds of edges | Light and form shadow; Hatching and cross-hatching; Edges
Texture | 2 | light | Suggest wood, cloth, leaves and stone with marks, not every detail | Hatching and cross-hatching
Horizon and eye level | 1 | space | Where the viewer's eye is decides where the lines meet |
One-point perspective | 2 | space | A horizon, one vanishing point, a road and a hallway | Drawing straight lines and ellipses; Horizon and eye level
Two-point perspective | 3 | space | Boxes and buildings seen from a corner | One-point perspective; Basic shapes
Atmospheric perspective | 1 | space | Far things lighter, softer and cooler | Value and shading
Composition basics | 1 | design | Thirds, one clear focal point, leading lines and balance |
Thumbnail sketches | 1 | design | Tiny value plans that test a composition in minutes | Composition basics; Seeing values
Gesture drawing | 3 | figure | Thirty-second poses that catch the movement before any detail | Drawing straight lines and ellipses
Figure proportions | 3 | figure | The head as a unit, and where the joints fall | Gesture drawing; Measuring proportions
Drawing people in a scene | 4 | figure | Small figures at the right size for their distance | Figure proportions; Two-point perspective
` },
{ id: 'watercolor', name: 'Watercolor', cat: 'Art', text: `
Paint a landscape in watercolor | 8 | paintings | Sky, distance, middle ground and foreground in one sitting, fresh and unfussy | Paint skies; Layering glazes; Painting trees and foliage; Painting water and reflections; Value sketch first; Know when to stop; Atmospheric depth in paint
Paper and its weight | 0.5 | materials | Cold-press 140 lb cotton paper, and why cheap paper fights you |
Brushes | 0.5 | materials | Rounds, flats and a mop; a good point matters more than size |
A limited palette | 1 | materials | A warm and a cool of each primary; tubes or pans |
Stretching or taping paper | 0.5 | materials | Keep the paper flat with tape, or stretch it wet | Paper and its weight
Water-to-paint ratio | 2 | control | Tea, milk, cream and butter: four mixes and when to use each | Brushes; A limited palette
Timing the wetness | 2 | control | Shiny, satin and damp: the paper's sheen tells what will happen | Paper and its weight
Wet-on-wet | 2 | control | Paint into wet paper for soft blooms and skies | Water-to-paint ratio; Timing the wetness
Wet-on-dry | 1 | control | Crisp edges painted onto dry paper | Water-to-paint ratio
Soft and hard edges | 2 | control | Choose each edge, and soften one with a damp brush | Wet-on-wet; Wet-on-dry
Lifting out | 1 | control | Take paint away with a damp brush or a tissue for lights | Wet-on-dry; Paper and its weight
Dry brush | 1 | control | Drag a nearly dry brush for texture on rocks and grass | Water-to-paint ratio
Masking fluid | 1 | control | Save small whites like sparkles and thin branches | Values in watercolor
Flat wash | 1 | washes | Even color across a big area, pulling a bead of paint | Water-to-paint ratio; Stretching or taping paper
Graded wash | 1 | washes | From dark to light without stripes | Flat wash
Variegated wash | 1 | washes | Two colors blending smoothly in one wash | Graded wash; Color mixing
Layering glazes | 2 | washes | Transparent layers over dry paint for depth | Flat wash; Wet-on-dry; Values in watercolor
Color temperature | 1 | color | Warm colors come forward, cool ones recede |
Color mixing | 3 | color | Greens, grays and darks from a limited palette | A limited palette; Color temperature
Seeing values | 1 | light | Squint to see masses of light and dark instead of lines |
Values in watercolor | 2 | color | Plan the lights first: white is the paper | Seeing values; Water-to-paint ratio
Paint skies | 2 | subjects | Clear, cloudy and sunset skies, mostly wet-on-wet | Wet-on-wet; Variegated wash
Painting trees and foliage | 3 | subjects | Masses of shape and light, not every leaf | Dry brush; Soft and hard edges; Color mixing; Masking fluid
Painting water and reflections | 2 | subjects | Vertical strokes, darker reflections, a few lights left white | Wet-on-dry; Lifting out; Soft and hard edges
Atmospheric depth in paint | 1 | subjects | Paler, cooler and softer toward the horizon | Color temperature; Graded wash
Composition basics | 1 | design | Thirds, one clear focal point, leading lines and balance |
Value sketch first | 1 | planning | A small pencil sketch in three values before you paint | Composition basics; Seeing values
Know when to stop | 1 | planning | Step back often and stop while it is still fresh | Layering glazes
` },
{ id: 'photo', name: 'Photography', cat: 'Art', text: `
Shoot and edit a photo story | 8 | story | Ten pictures that tell one story, shot well, edited to match, in a good order | Edit a consistent set; Shoot in manual mode; Sequencing a story; Photographing people; Shooting in low light
Sequencing a story | 2 | story | An opening image, a mix of distances, and an image to close on | Candid street moments; Framing and layers; Lenses and focal length
Know your camera | 1 | camera | Buttons, dials, menus, battery and cards, on a phone or a camera |
Holding the camera steady | 0.5 | camera | Elbows in, breathe out, a gentle press | Know your camera
Focus modes | 1 | camera | Single and continuous autofocus, focus points, focus and recompose | Know your camera
Lenses and focal length | 2 | camera | Wide, normal and telephoto, and how each changes perspective | Know your camera
The exposure triangle | 1 | exposure | How aperture, shutter and ISO trade light for side effects | Know your camera
Aperture | 2 | exposure | f-numbers, depth of field and background blur | The exposure triangle
Shutter speed | 2 | exposure | Freeze or blur motion; the slowest speed you can hold steady | The exposure triangle; Holding the camera steady
ISO | 1 | exposure | Sensitivity and noise | The exposure triangle
Metering and histograms | 2 | exposure | Read the meter and the histogram; keep highlights from clipping | The exposure triangle
Exposure compensation | 1 | exposure | Make a semi-automatic mode brighter or darker on purpose | Metering and histograms
Shoot in manual mode | 3 | exposure | Set all three yourself in steady light | Aperture; Shutter speed; ISO; Exposure compensation
White balance | 1 | light | Correct the color casts of lamps, shade and daylight | Know your camera
Quality of light | 2 | light | Hard and soft light, its direction, and the golden hour |
Shooting in low light | 2 | light | Wide apertures, higher ISO, bracing and stillness | Shoot in manual mode; Quality of light
Composition basics | 1 | design | Thirds, one clear focal point, leading lines and balance |
Framing and layers | 2 | seeing | Foreground, middle and background; frames within the frame | Composition basics
Backgrounds | 1 | seeing | Check the edges and what is behind the subject before you press | Composition basics; Aperture
Photographing people | 3 | subjects | Ask, put them at ease, eyes in focus, flattering light | Focus modes; Quality of light; Backgrounds
Candid street moments | 3 | subjects | Anticipate, pre-focus, and be respectful | Focus modes; Shutter speed; Framing and layers
RAW versus JPEG | 0.5 | editing | Why RAW leaves more room for editing | Know your camera
Organizing photos | 1 | editing | Import, keywords, picks and rejects |
Basic edits | 2 | editing | Crop, straighten, exposure, contrast, highlights and shadows | RAW versus JPEG; Organizing photos; Metering and histograms
Color editing | 2 | editing | White balance, saturation and HSL without going garish | Basic edits; White balance
Black and white conversion | 1 | editing | Convert by tone, not just by removing the color | Basic edits
Edit a consistent set | 2 | editing | One look across a series: a preset as a start, then adjust each | Color editing; Black and white conversion
` },
{ id: 'signs', name: 'Sign writing', cat: 'Art', text: `
Paint a shop sign by hand | 12 | sign | A two-line panel with a name and a trade, evenly spaced and weatherproof | Lay out a sign; Letter a word with a lettering brush; Outlines and drop shadows; Prepare a sign panel; Varnish and weatherproofing; Lowercase script; Roman capitals
Letter a word with a lettering brush | 4 | sign | One even, well-spaced word on a practice board | Block (sans serif) capitals; Letter spacing
Outlines and drop shadows | 3 | sign | An outline or a shadow that sits evenly around each letter | Letter a word with a lettering brush; Curved strokes
Sign writing tools | 0.5 | tools | Quills, flats, a mahl stick, enamels, a palette and a pounce wheel |
Cleaning brushes | 0.5 | tools | Thinner first, then oil to keep the hairs soft | Sign writing tools
Holding a lettering brush | 1 | brush | Like a pencil but looser, rolling it between the fingers | Sign writing tools
Paint consistency | 1 | paint | Thin the enamel so it flows without running | Sign writing tools
Color for signs | 1 | paint | Contrast that reads from a distance: light on dark, or dark on light |
Loading and palleting | 2 | brush | Work paint into the brush and flatten it to a chisel edge | Holding a lettering brush; Paint consistency; Cleaning brushes
Using a mahl stick | 1 | brush | Rest your hand on the stick to steady long strokes | Holding a lettering brush
Pull strokes | 4 | brush | Vertical and horizontal strokes of an even width | Loading and palleting; Using a mahl stick
Curved strokes | 4 | brush | O, S and C shapes with a turning brush | Pull strokes
Letter anatomy | 1 | letters | Cap height, x-height, baseline, stems, bowls and serifs |
Casual alphabet | 6 | letters | A quick single-stroke brush alphabet | Pull strokes; Curved strokes; Letter anatomy
Block (sans serif) capitals | 6 | letters | Even-weight Gothic capitals built from several strokes | Pull strokes; Curved strokes; Letter anatomy
Roman capitals | 10 | letters | Thick and thin strokes and serifs from a chisel brush | Block (sans serif) capitals
Lowercase script | 8 | letters | A flowing, connected script for the trade line | Casual alphabet
Letter spacing | 2 | layout | Space by eye: round letters closer, straight ones farther apart | Letter anatomy
Word and line spacing | 1 | layout | Balance the lines and the margins on a panel | Letter spacing
Hierarchy and legibility | 1 | layout | What must be read from across the street, and how big it must be |
Pounce patterns | 1 | layout | Perforate a paper pattern and transfer it with chalk dust | Sign writing tools
Lay out a sign | 3 | layout | A thumbnail, scaled up with a grid, and guidelines snapped on | Word and line spacing; Hierarchy and legibility; Pounce patterns; Color for signs
Surface preparation | 1 | surface | Clean, degrease and scuff a surface so the paint grips |
Prepare a sign panel | 2 | surface | Sand, prime and lay a background coat on board or metal | Surface preparation
Varnish and weatherproofing | 1 | surface | Clear coats for outdoor signs and the drying time between them | Prepare a sign panel
` },
{ id: 'swim', name: 'Swimming', cat: 'Body', text: `
Swim 400 meters freestyle | 10 | endurance | Sixteen lengths without stopping, at an easy, steady pace | Freestyle with side breathing; Pacing a long swim; Open turns at the wall; Treading water
Pacing a long swim | 3 | endurance | An easy, even pace you could hold all day | Freestyle with side breathing; Bilateral breathing; Interval sets
Interval sets | 3 | endurance | 4 × 50 with short rests, building to 4 × 100 | Freestyle with side breathing
Pool safety | 0.5 | water | Lanes, depth markings, and swimming where a lifeguard can see you |
Goggles and gear | 0.5 | water | Goggles that seal, a cap, and how to keep them from fogging |
Comfortable in water | 1 | water | Stand, walk and splash in chest-deep water without tension | Pool safety
Breath control | 1 | water | Breathe in above, blow bubbles out below, steady and slow | Comfortable in water
Putting your face in | 0.5 | water | Face down with eyes open behind goggles | Comfortable in water; Goggles and gear
Floating on your front | 1 | float | A starfish float, face down and relaxed | Putting your face in; Breath control
Floating on your back | 1 | float | Ears in, hips up, chin slightly lifted | Comfortable in water
Recovering to standing | 0.5 | float | From a float back to your feet, calmly | Floating on your front; Floating on your back
Push and glide | 1 | float | Push off the wall and glide as far as you can | Floating on your front; Recovering to standing
Streamline | 1 | body | Arms overhead, hands stacked, upper arms squeezing your ears | Push and glide
Body position | 2 | body | Head down, hips high, long and flat | Streamline
Rotation | 2 | body | Roll along your long axis with each stroke | Freestyle arm stroke
Flutter kick | 2 | kick | Small, quick kicks from the hip with loose ankles | Push and glide
Kicking with a board | 1 | kick | Lengths of kick holding a kickboard | Flutter kick; Breath control
Kicking on your side | 2 | kick | Kick on your side, one arm forward, face turned up to breathe | Kicking with a board; Floating on your back
Freestyle arm stroke | 3 | stroke | Entry, catch, pull, push and recovery | Body position; Flutter kick
Side breathing | 3 | breath | Turn your head with the rotation, one goggle staying in the water | Rotation; Breath control; Kicking on your side
Bilateral breathing | 2 | breath | Breathe every three strokes, to both sides | Side breathing
Freestyle with side breathing | 6 | stroke | Whole lengths of freestyle breathing without lifting your head | Side breathing; Freestyle arm stroke
Sculling | 1 | stroke | Small figure-eight hand movements to feel the water | Floating on your back
Deep water confidence | 1 | safety | Swim and rest in water over your head | Floating on your back; Recovering to standing
Treading water | 2 | safety | Stay upright in deep water with an eggbeater or scissor kick | Sculling; Deep water confidence
Open turns at the wall | 1 | skills | Touch, tuck, turn and push off on your side | Push and glide; Streamline
` },
{ id: 'run10k', name: 'A first 10K', cat: 'Body', text: `
Run a 10K race | 2 | race | Start easy, settle in, finish strong: 6.2 miles without walking | Run 10 kilometers in training; Race-day plan; Taper week
Taper week | 1 | race | Cut your distance by about half in the last week, keep a little speed | Run 10 kilometers in training
Race-day plan | 1 | race | Bib, breakfast, warm-up, a slow start and your own pace | Pacing strategy; Clothes for the weather; Fueling and hydration
Pacing strategy | 1 | race | Even or negative splits: the second half as fast as the first | Effort and heart rate; Tempo runs; Running with a watch or app
Running shoes | 0.5 | gear | Fit and comfort over brand; replace them every 300 to 500 miles |
Clothes for the weather | 0.5 | gear | Layers, no cotton, dress as if it were 15 °F warmer |
Running with a watch or app | 0.5 | gear | Track time and distance, but don't chase numbers on easy days |
Easy pace | 1 | base | A pace at which you can talk in full sentences |
Run-walk intervals | 3 | base | One minute running, two walking, three times a week | Running shoes; Easy pace
Run 20 minutes nonstop | 6 | base | The first continuous run, slow enough to finish | Run-walk intervals; Running form; Warming up
Run 5 kilometers | 8 | base | Thirty to forty minutes at an easy pace | Run 20 minutes nonstop; A weekly schedule
Warming up | 0.5 | body | Five minutes of walking and easy drills before you run |
Cooling down and stretching | 0.5 | body | Walk it out, then gentle stretches for calves, hamstrings and hips | Warming up
Running form | 2 | body | Tall, relaxed shoulders, quick short steps, landing under your hips | Run-walk intervals
Strength for runners | 3 | body | Squats, lunges, calf raises and planks twice a week | Warming up
A weekly schedule | 1 | plan | Three or four runs a week with rest days between them |
The 10 percent rule | 0.5 | plan | Grow your weekly distance slowly to stay healthy | A weekly schedule
Effort and heart rate | 1 | plan | Perceived effort, heart-rate zones, and what easy really means | Easy pace
Long run | 6 | training | One slower, longer run each week, about half a mile more each time | Run 5 kilometers; The 10 percent rule
Tempo runs | 4 | training | Twenty minutes at a comfortably hard effort | Run 5 kilometers; Effort and heart rate
Strides | 1 | training | Short, relaxed accelerations that keep the legs quick | Running form
Hill repeats | 2 | training | Short uphill efforts for strength | Run 5 kilometers; Running form
Run 8 kilometers | 8 | training | Five miles at an easy pace on your long run | Long run; Niggles versus injuries; Fueling and hydration
Run 10 kilometers in training | 8 | training | The full distance once or twice before race day | Run 8 kilometers; Tempo runs; Hill repeats; Strides; Strength for runners
Rest and sleep | 1 | recovery | Recovery days and seven to nine hours of sleep |
Fueling and hydration | 1 | recovery | Eat a little before, drink to thirst, rehearse your race-day food |
Niggles versus injuries | 1 | recovery | When to rest, when to see someone, and the common runner's aches | Cooling down and stretching; Rest and sleep
` },
{ id: 'climb', name: 'Climbing', cat: 'Body', text: `
Lead climb a sport route | 6 | lead | Clip your way up a route with a trusted belayer, and lower off the top | Clipping quickdraws; Falling on lead; Lead belaying; Climb 5.9 on top rope; Cleaning a sport anchor
Clipping quickdraws | 2 | lead | Clip from a good stance at waist height, with no back-clips or z-clips | Climb 5.9 on top rope; Quickdraws and bolts
Falling on lead | 2 | lead | Practice falls: let go, look down, legs out, never grab a draw | Clipping quickdraws
Soft catches | 2 | lead | A timed hop or step that softens a lead fall | Top-rope belaying
Lead belaying | 4 | lead | Feed slack quickly, keep it tidy, give a soft catch | Top-rope belaying; Quickdraws and bolts; Soft catches
Cleaning a sport anchor | 2 | lead | Thread or lower through the anchor, talking it through first | Quickdraws and bolts; Figure-eight follow-through; Climbing commands
Gym orientation | 0.5 | basics | Grades, colors, rules, mats and where not to stand |
Bouldering safely | 1 | basics | Falling onto the mats, climbing down and spotting | Gym orientation
Climbing shoes and chalk | 0.5 | gear | Snug but not painful shoes, chalk to keep hands dry |
Harness and helmet | 0.5 | gear | Put it on, check the buckles and the leg loops |
Quickdraws and bolts | 1 | gear | How draws, bolts and anchors work, and what to check |
Footwork basics | 3 | technique | Look at your feet, place the big toe precisely, keep feet quiet | Climbing shoes and chalk
Straight arms | 2 | technique | Hang from bones, not muscles; push with your legs | Footwork basics
Hip position and flagging | 3 | technique | Turn a hip into the wall and flag a leg for balance | Straight arms
Resting on route | 2 | technique | Shake out, find rests and breathe | Straight arms
Reading a route | 1 | technique | Plan the holds and the rests from the ground | Climb V1 boulders
Climb V1 boulders | 6 | bouldering | Easy problems with good feet and calm movement | Bouldering safely; Footwork basics; Straight arms
Warm-up for climbing | 0.5 | fitness | Easy climbs and mobility before trying hard |
Finger strength | 4 | fitness | Build up slowly: tendons adapt more slowly than muscles | Climb V1 boulders; Warm-up for climbing
Figure-eight follow-through | 1 | ropes | Tie in through both loops, neatly dressed, with a long tail | Harness and helmet
Belay device setup | 0.5 | ropes | Load a tube or assisted-braking device right, locker locked | Harness and helmet
Partner checks | 0.5 | ropes | Knot, harness, device and the rope's end, every single time | Figure-eight follow-through; Belay device setup
Climbing commands | 0.5 | ropes | On belay, climbing, take, lower: clear and confirmed |
Top-rope belaying | 3 | ropes | The brake hand never leaves the rope; take in, lock off, lower smoothly | Belay device setup; Partner checks
Climb on top rope | 4 | top rope | Climb and be lowered with confidence | Partner checks; Climbing commands; Footwork basics
Climb 5.9 on top rope | 10 | top rope | Steady climbing on vertical and slightly overhanging walls | Climb on top rope; Hip position and flagging; Reading a route; Resting on route; Finger strength
` },
{ id: 'chess', name: 'Chess', cat: 'Games & words', text: `
Win a rated game at a club | 4 | play | Beat a rated opponent in a slow game, with a plan from opening to endgame | Play a whole game with a plan; Basic endgames; Tactics: combinations; Use a chess clock
Play a whole game with a plan | 6 | play | Open well, choose a plan in the middlegame, then convert or hold the end | Making a plan; One opening for White; One defense for Black; Blunder check; Review your games
Use a chess clock | 1 | play | Time controls, touch-move, and pressing the clock with the moving hand | Chess notation
Review your games | 2 | play | Write the moves down, then find the turning points before asking an engine | Chess notation
How the pieces move | 1 | rules | King, queen, rook, bishop, knight and pawn |
Check and checkmate | 1 | rules | Check, getting out of it, and how a game ends | How the pieces move
Special moves | 1 | rules | Castling, en passant and promotion | How the pieces move
Draws | 0.5 | rules | Stalemate, repetition, the 50-move rule and too little material | Check and checkmate
Chess notation | 1 | rules | Read and write moves like Nf3 and exd5 | How the pieces move
Piece values | 0.5 | basics | Pawn 1, knight and bishop 3, rook 5, queen 9 | How the pieces move
Blunder check | 1 | thinking | Before each move, ask what it allows | Piece values
Calculation | 5 | thinking | Checks, captures and threats first, two or three moves deep | Chess notation
Mate with king and queen | 1 | endgame | Box the king in with the queen, then bring your own king | Check and checkmate
Mate with king and rook | 1 | endgame | Cut the king off one rank at a time | Mate with king and queen
King and pawn endings | 3 | endgame | Opposition, the square of the pawn and key squares | Special moves; Draws
Basic endgames | 4 | endgame | The Lucena and Philidor rook endings, and trading into a won ending | King and pawn endings; Mate with king and rook
Forks | 1 | tactics | One piece attacks two | Piece values
Pins and skewers | 1 | tactics | Attacks through a piece onto the one behind it | Piece values
Discovered attacks | 1 | tactics | Move one piece to unmask another | Pins and skewers
Back-rank mates | 0.5 | tactics | A king trapped behind its own pawns | Check and checkmate
Removing the defender | 1 | tactics | Capture or lure away the piece that guards | Forks
Tactics: combinations | 10 | tactics | Spot two- and three-move combinations in a few puzzles every day | Forks; Pins and skewers; Discovered attacks; Removing the defender; Back-rank mates; Calculation
Opening principles | 2 | opening | Take the center, develop knights and bishops, castle early | Special moves; Piece values
One opening for White | 3 | opening | A simple setup like the Italian or the London, five or six moves deep | Opening principles; Chess notation
One defense for Black | 3 | opening | An answer to 1.e4 and to 1.d4, with the ideas behind the moves | Opening principles; Chess notation
Pawn structure | 3 | strategy | Isolated, doubled and passed pawns, and weak squares | Opening principles
Good and bad pieces | 2 | strategy | Active pieces, outposts for knights, and bad bishops | Pawn structure
Making a plan | 3 | strategy | Find a weakness, improve your worst piece, play where you are stronger | Good and bad pieces; Calculation
` },
{ id: 'speak', name: 'Public speaking', cat: 'Games & words', text: `
Give a 10-minute talk to a room | 2 | talk | Hold a room for ten minutes with one clear message and land the ending | Rehearse out loud; Handle nerves; Open with a hook; A strong close; Answer questions; Check the room and tech
Answer questions | 1 | talk | Listen, repeat the question, answer briefly, admit what you don't know | Knowing your audience; Pace and pauses
Check the room and tech | 0.5 | talk | Arrive early; test the clicker, the microphone and the screen | Simple slides
Knowing your audience | 1 | message | Who they are, what they know and what they need from you |
One main message | 1 | message | The one sentence you want them to repeat afterward | Knowing your audience
Structure a talk | 2 | message | An opening, three points and a close, with signposts along the way | One main message
Stories and examples | 2 | message | A concrete story beats a list of facts | One main message
Open with a hook | 1 | message | A question, a surprise or a story in the first thirty seconds | Structure a talk; Stories and examples
A strong close | 1 | message | Return to the message, ask for something, then stop | Structure a talk
Simple slides | 2 | visuals | One idea per slide, big type, pictures over bullet points | Structure a talk
Speaking notes | 1 | delivery | Key words on cards, not a script | Structure a talk
Time your talk | 0.5 | delivery | Cut it to fit, and know what to drop if you run long | Structure a talk
Opening lines by heart | 0.5 | delivery | Learn the first few sentences so the start is calm | Open with a hook
Record and review | 1 | delivery | Film a run-through and watch it once with the sound off | Speaking notes
Rehearse out loud | 3 | delivery | Full run-throughs on your feet, timed, at least three times | Record and review; Simple slides; Vocal variety; Eye contact; Filler words; Using the space; Time your talk
Breathing for speaking | 1 | voice | Low, slow breaths that carry the voice |
Voice projection | 2 | voice | Reach the back row without shouting | Breathing for speaking
Pace and pauses | 2 | voice | Slow down; a pause lets a point land | Breathing for speaking
Vocal variety | 2 | voice | Change pitch, volume and speed to keep attention | Voice projection; Pace and pauses
Filler words | 1 | voice | Swap um and like for a short silence | Pace and pauses
Posture and stance | 1 | body | Grounded feet, open shoulders, still when you make a point |
Gestures | 1 | body | Natural movements that match the words | Posture and stance
Eye contact | 1 | body | One person per thought, all around the room | Posture and stance
Using the space | 1 | body | Move with a purpose, stand still to land a point | Posture and stance; Gestures
Practice small | 2 | mind | Toasts, meeting updates and short club speeches first |
Handle nerves | 2 | mind | Treat adrenaline as energy, with a routine before you begin | Breathing for speaking; Practice small; Opening lines by heart
` },
{ id: 'novel', name: 'A first novel', cat: 'Games & words', text: `
Finish a revised first novel | 20 | revise | A complete novel, rewritten once, that a stranger can read to the end | Structural revision; Line editing; Use reader feedback
Let it rest | 0.5 | revise | Put the draft away for a few weeks before you reread it | Finish the first draft
Reverse outline | 2 | revise | List what each scene actually does | Let it rest
Structural revision | 30 | revise | Cut, move and add scenes until the shape works | Reverse outline; Character arcs
Line editing | 15 | revise | Sentence by sentence: cut, sharpen, read aloud | Structural revision; Punctuating dialogue
Beta readers | 2 | feedback | Two or three readers of your genre, asked specific questions | Finish the first draft
Use reader feedback | 4 | feedback | Look for patterns, not single opinions, and keep your own vision | Beta readers; Structural revision
Read like a writer | 2 | craft | Read novels in your genre and note how they work |
Know your genre | 1 | craft | What its readers expect, its usual length and shape | Read like a writer
A premise | 1 | idea | Who wants what and what stands in the way, in one sentence | Know your genre
A protagonist who wants something | 2 | character | A concrete goal and a deeper need that pull against each other | A premise
Antagonist and obstacles | 2 | character | Forces that push back harder as the story goes on | A protagonist who wants something
Supporting cast | 2 | character | Each with a want of their own and a distinct way of talking | A protagonist who wants something
Character arcs | 2 | character | How the protagonist has changed by the end | A protagonist who wants something; Midpoint and climax
Point of view | 1 | voice | First or third person, close or distant, and sticking to it | Read like a writer
Tense | 0.5 | voice | Past or present, and how it changes the feel | Point of view
Setting with rules | 2 | world | A place that shapes what the characters can and cannot do | A premise
Three-act structure | 2 | plot | Setup, confrontation and resolution, and the turns between them | A premise
Scenes and sequels | 2 | plot | Goal, conflict, setback; then reaction, dilemma, decision | Three-act structure
Outline or discovery | 1 | plot | Plan ahead or explore, with a light map either way | Three-act structure
Midpoint and climax | 2 | plot | A turn in the middle, and an ending that pays off the setup | Three-act structure; Antagonist and obstacles
A writing habit | 4 | habit | A time, a place and a daily word count |
Tracking word count | 0.5 | habit | A simple log: 80,000 words is 400 days of 200 words | A writing habit
Keep going through the middle | 2 | habit | Leave notes, skip ahead, write the scene you can see | A writing habit
Showing and telling | 2 | prose | Dramatize what matters, summarize what doesn't | Read like a writer
Dialogue | 3 | prose | Subtext, interruptions, and plain "said" | Supporting cast; Showing and telling
Punctuating dialogue | 1 | prose | Commas, quotation marks, tags and a new paragraph for each speaker | Dialogue
Description | 2 | prose | Specific details through a character's senses | Showing and telling; Setting with rules
Pacing | 2 | prose | Short scenes speed up, reflection slows down | Scenes and sequels
Write a first chapter | 6 | draft | Start late, raise a question, show what the hero wants | Scenes and sequels; Point of view; Dialogue; Description; Tense
Finish the first draft | 200 | draft | Write to the end without going back to polish | Write a first chapter; Tracking word count; Outline or discovery; Midpoint and climax; Pacing; Keep going through the middle
` },
{ id: 'knit', name: 'Knitting', cat: 'Making & home', text: `
Knit a sweater that fits | 40 | garment | A top-down raglan pullover in your size | Knit a hat; Raglan increases; Pick up stitches; Gauge swatch; Bind off loosely; Blocking; Weave in ends; Joining a new ball; Fixing mistakes; Try on as you go
Raglan increases | 2 | garment | Four lines of increases that shape the yoke from the neck down | Increases; Read a pattern; Stitch markers
Try on as you go | 1 | garment | Put the stitches on waste yarn and try it on to check the length | Raglan increases
Yarn weights and fibers | 0.5 | materials | Fingering to bulky; wool, cotton and acrylic and how they behave |
Needles | 0.5 | materials | Straight, circular and double-pointed; sizes in US numbers and millimeters |
Slip knot and cast on | 1 | basics | A slip knot and the long-tail cast-on | Yarn weights and fibers; Needles
Knit stitch | 2 | basics | Insert, wrap, pull through, slip off | Slip knot and cast on
Purl stitch | 2 | basics | The knit stitch's mirror, worked from the front | Knit stitch
Even tension | 3 | basics | Wrap the yarn through your fingers so every stitch is the same size | Knit stitch
Bind off | 0.5 | basics | Lift one stitch over the next to finish an edge | Knit stitch
Garter stitch scarf | 4 | projects | Knit every row, with even tension, all the way to the end | Knit stitch; Bind off; Even tension
Knit a hat | 6 | projects | A ribbed brim, a body in the round, decreases at the crown | Knit in the round; Ribbing; Decreases; Garter stitch scarf
Stockinette | 2 | fabric | Knit one row, purl the next; the right side and the wrong side | Purl stitch
Ribbing | 2 | fabric | Knit 2, purl 2, for stretchy cuffs and hems | Purl stitch
Reading your knitting | 2 | skills | Tell knits from purls and count the rows | Stockinette; Ribbing
Fixing mistakes | 3 | skills | Unknit, ladder down, and pick up a dropped stitch | Reading your knitting
Knit in the round | 2 | skills | Join without twisting, on circular needles or with magic loop | Stockinette; Needles
Stitch markers | 0.5 | skills | Mark sections and the start of each round | Knit in the round
Joining a new ball | 0.5 | skills | Start new yarn at an edge or with a spit splice | Knit stitch
Read a pattern | 2 | skills | Abbreviations, repeats, sizes and schematics | Reading your knitting; Increases; Decreases
Gauge swatch | 1 | skills | Knit, wash and measure a square to match the pattern's gauge | Stockinette; Blocking
Increases | 1 | shaping | Make one left and right, knit front and back | Stockinette
Decreases | 1 | shaping | K2tog and SSK, and which way each one leans | Stockinette
Bind off loosely | 0.5 | finishing | A stretchy bind-off for necklines and cuffs | Bind off
Blocking | 1 | finishing | Wet the piece, shape it and let it dry flat | Bind off
Weave in ends | 0.5 | finishing | Hide the yarn tails along the purl bumps | Bind off
Pick up stitches | 1 | finishing | Pick up evenly around a neckline for a ribbed band | Ribbing; Reading your knitting
` },
{ id: 'wood', name: 'Woodworking', cat: 'Making & home', text: `
Build a small side table | 20 | project | Four legs, aprons and a top, square and steady, with a finish | Mortise and tenon joints; Glue-up and clamping; Attach a tabletop; Apply a finish; Square and flat stock; Build a box; Cut list and plan
Build a box | 6 | project | A simple box with rabbeted corners to practice accuracy | Dado and rabbet; Glue-up and clamping; Checking for square
Cut list and plan | 1 | project | Draw the piece, then list every part and its size | Measuring and marking; Wood movement; Choosing lumber
Shop safety | 1 | safety | Eye and ear protection, dust, push sticks, no loose sleeves |
Power saw safety | 1 | safety | Guards, kickback and fences on circular and table saws | Shop safety
Measuring and marking | 1 | layout | Tape, combination square, marking knife and a sharp pencil |
Marking gauge | 0.5 | layout | Scribe a line parallel to an edge | Measuring and marking
Checking for square | 0.5 | layout | A square, the diagonals, and winding sticks | Measuring and marking
Reading wood grain | 1 | wood | Grain direction, tear-out, and which way to plane |
Wood movement | 1 | wood | Wood swells and shrinks across the grain; design for it | Reading wood grain
Choosing lumber | 1 | wood | Hardwood or softwood, board feet, and picking straight boards | Reading wood grain
Using a drill | 1 | tools | Drill straight holes, countersink, drive screws without stripping them |
Sharpening | 2 | tools | Flatten the back and hone the bevel on stones or sandpaper |
Hand saw basics | 2 | cutting | Start a cut, follow a line, crosscut and rip | Measuring and marking; Shop safety
Chisel basics | 2 | cutting | Pare and chop with a sharp chisel, the bevel the right way | Sharpening
Hand plane basics | 3 | cutting | Set the iron, plane with the grain, take thin shavings | Sharpening; Reading wood grain
Crosscuts and rips with power | 2 | cutting | Clean, square cuts with a circular saw or table saw | Power saw safety; Measuring and marking
Square and flat stock | 4 | stock | Boards milled flat, straight and square, by hand or machine | Hand plane basics; Crosscuts and rips with power; Checking for square
Dado and rabbet | 2 | joinery | Grooves and steps cut with a saw and chisel, or a router | Chisel basics; Hand saw basics
Mortise and tenon joints | 6 | joinery | Chop a mortise and saw a tenon that fits snugly | Chisel basics; Hand saw basics; Square and flat stock; Marking gauge
Wood glue | 0.5 | assembly | Open time, squeeze-out, and joints that need no screws |
Glue-up and clamping | 2 | assembly | Dry fit, even glue, enough clamps, check for square | Checking for square; Wood glue
Attach a tabletop | 1 | assembly | Buttons or figure-eight fasteners that let the top move | Wood movement; Using a drill
Sanding | 1 | finish | Through the grits, with the grain, without rounding the edges |
Surface prep for finish | 1 | finish | Remove glue squeeze-out, raise the grain, a final sanding | Sanding; Glue-up and clamping
Apply a finish | 2 | finish | Oil, wipe-on polyurethane or shellac in thin coats | Surface prep for finish
` },
{ id: 'garden', name: 'Gardening', cat: 'Making & home', text: `
Harvest a season of vegetables | 4 | harvest | Plan, plant, tend and pick from spring until frost | Succession planting; Harvesting at the right time; Pest and disease basics; Watering well; Plant out seedlings
Harvesting at the right time | 1 | harvest | Pick when ripe, and often, to keep plants producing | Pruning tomatoes; Feeding plants; Weeding
Your hardiness zone and frost dates | 0.5 | plan | When the last spring frost and the first fall frost usually come |
Sun and site | 0.5 | plan | Six to eight hours of sun, near water, out of the wind |
Choosing what to grow | 1 | plan | Easy crops you will eat: lettuce, beans, tomatoes, zucchini and herbs | Your hardiness zone and frost dates
Raised beds or rows | 2 | plan | Build a bed or prepare rows, with paths you never step off | Sun and site; Improving soil
Garden plan | 1 | plan | What goes where: spacing, height, and families together | Raised beds or rows; Choosing what to grow
Crop rotation | 1 | plan | Move plant families each year to break pest cycles | Garden plan
Succession planting | 1 | plan | Sow a little every two weeks for a steady harvest | Direct sowing; Thinning
Soil types | 1 | soil | Sand, silt, clay and loam, and the squeeze test |
Soil test | 0.5 | soil | pH and nutrients from a kit or a lab | Soil types
Compost | 2 | soil | Greens and browns, moisture, air and turning |
Improving soil | 1 | soil | Add compost and mulch instead of digging every year | Soil test; Compost
Reading a seed packet | 0.5 | seeds | Depth, spacing, days to harvest, and whether to sow indoors |
Direct sowing | 1 | seeds | Sow in the bed at the right depth and keep it moist | Reading a seed packet; Garden plan
Starting seeds indoors | 2 | seeds | Trays, seed-starting mix, warmth and strong light | Reading a seed packet; Your hardiness zone and frost dates
Hardening off | 0.5 | seeds | A week of longer and longer outdoor time before planting | Starting seeds indoors
Plant out seedlings | 1 | planting | Plant at the right depth, water in, shelter from wind | Hardening off; Garden plan
Thinning | 0.5 | planting | Pull extra seedlings so the rest have room | Direct sowing
Staking and trellising | 1 | planting | Support tomatoes, beans and peas early | Plant out seedlings
Pruning tomatoes | 1 | care | Pinch the suckers on vining types for air and light | Staking and trellising
Mulching | 0.5 | care | Straw or leaves to hold moisture and stop weeds | Improving soil
Watering well | 1 | care | Deeply and less often, at the roots, in the morning | Mulching
Identifying seedlings | 1 | care | Tell crop sprouts from weeds | Direct sowing
Weeding | 1 | care | Small and often; hoe on a dry day | Identifying seedlings
Feeding plants | 1 | care | Compost, a balanced fertilizer, and not too much nitrogen | Soil test
Pest and disease basics | 2 | care | Inspect leaves, pick pests off, use row covers, invite predators | Identifying seedlings; Crop rotation
` },
{ id: 'repair', name: 'Home repair', cat: 'Making & home', text: `
Handle common repairs yourself | 4 | home | Fix the small things before they become expensive | Patch drywall; Fix a running toilet; Fix a dripping faucet; Replace a light fixture; Caulk a tub; Unclog a drain; Paint a room; Hang heavy things securely; Weatherstripping
A basic toolkit | 0.5 | tools | Hammer, screwdrivers, pliers, tape measure, level, utility knife and stud finder |
Measuring and marking | 1 | layout | Tape, combination square, marking knife and a sharp pencil |
Using a drill | 1 | tools | Drill straight holes, countersink, drive screws without stripping them |
Using a level | 0.5 | tools | Read the bubble, check both ways, use a laser on long runs | A basic toolkit
Utility knife skills | 0.5 | tools | Score, cut and scrape safely with a fresh blade | A basic toolkit
Finding studs | 0.5 | walls | A stud finder, knocking, and outlets and nail heads as clues | A basic toolkit
Wall anchors | 0.5 | walls | Which anchor holds which weight in drywall or plaster | Using a drill
Hang heavy things securely | 1 | walls | Mirrors, shelves and TVs into studs or the right anchors | Finding studs; Wall anchors; Measuring and marking; Using a level
Patch small holes | 0.5 | walls | Spackle, a putty knife and a light sanding |
Patch drywall | 2 | walls | Cut out the damage, back it, then mud, tape and feather | Patch small holes; Finding studs
Paint prep | 1 | paint | Clean, fill, sand, tape and lay drop cloths | Patch small holes
Cutting in | 1 | paint | A steady brush line along trim and ceilings | Paint prep
Rolling a wall | 1 | paint | Load the roller, roll a W, keep a wet edge | Paint prep
Paint a room | 4 | paint | Two coats, clean lines, and the room back in order the same day | Cutting in; Rolling a wall
Shut off water | 0.5 | plumbing | Find the main and fixture valves, and test them |
How a toilet works | 0.5 | plumbing | Tank, flapper, fill valve, float and overflow tube |
Plunging | 0.5 | plumbing | A cup plunger for sinks, a flange plunger for toilets |
Remove a P-trap | 0.5 | plumbing | A bucket under, loosen the slip nuts, clean it, put it back | Shut off water
Unclog a drain | 1 | plumbing | Plunge first, then a drain snake, then clean the trap | Plunging; Remove a P-trap
Fix a running toilet | 1 | plumbing | Adjust the float, replace the flapper or the fill valve | Shut off water; How a toilet works
Fix a dripping faucet | 1 | plumbing | Replace the cartridge or the washer | Shut off water
Caulk a tub | 1 | seal | Remove the old bead, clean, tape and run a smooth new line | Utility knife skills
Weatherstripping | 1 | seal | Seal drafty doors and windows | Measuring and marking; Utility knife skills
Electrical safety | 0.5 | electric | Turn off the power, test that it is off, and never trust a switch alone |
Breaker panel basics | 0.5 | electric | Find and label circuits; reset a tripped breaker | Electrical safety
Using a voltage tester | 0.5 | electric | A non-contact tester to check before you touch | Electrical safety
Replace a light switch | 1 | electric | Note the wires, swap like for like, tighten the screws | Breaker panel basics; Using a voltage tester
Replace a light fixture | 2 | electric | Support the weight; black to black, white to white, ground to ground | Replace a light switch; Using a drill
` },
{ id: 'electronics', name: 'Electronics', cat: 'Making & home', text: `
Build a gadget with a microcontroller | 10 | build | A sensor, a screen and a button in a small box that runs on its own | Read a sensor; Drive a display; Solder a project board; Power from a battery; Debounce a button; Drive a buzzer or motor; Debugging a circuit
Read a sensor | 2 | build | Temperature or light, through an analog pin or I2C | Analog input; Serial communication (I2C)
Drive a display | 2 | build | Text on a small OLED screen | Serial communication (I2C)
Solder a project board | 3 | build | Move the breadboard circuit onto perfboard | Soldering; Reading a schematic
Power from a battery | 1 | build | Battery types, a regulator, and how long it will last | Power and heat; Diodes; Using a multimeter; Capacitors
Drive a buzzer or motor | 1 | build | A transistor and PWM to make sound or motion | Transistors as switches; PWM
Electrical safety | 0.5 | safety | Turn off the power, test that it is off, and never trust a switch alone |
Voltage, current and resistance | 2 | theory | What each one is, with water in pipes as a picture |
Ohm's law | 1 | theory | V = I × R, and using it to size parts | Voltage, current and resistance
Series and parallel | 2 | theory | How resistances and currents add up | Ohm's law
Power and heat | 1 | theory | P = V × I, and why resistors get warm | Ohm's law
Voltage dividers | 1 | theory | Two resistors that make a smaller voltage | Series and parallel
Reading a schematic | 2 | theory | The symbols, and how a drawing maps to real parts | Breadboards
Using a multimeter | 1 | tools | Measure voltage, current, resistance and continuity safely | Voltage, current and resistance; Electrical safety
Breadboards | 1 | tools | Rows and rails, and building a circuit without solder |
Soldering | 3 | tools | A clean tip, heat the joint, feed the solder, a shiny cone | Electrical safety
Debugging a circuit | 2 | tools | Check power first, then each connection, with the meter | Using a multimeter; Reading a schematic
Resistors and color codes | 0.5 | parts | Read the bands and choose a value | Ohm's law
LEDs and current limiting | 1 | parts | Polarity, and the resistor every LED needs | Resistors and color codes; Series and parallel
Capacitors | 1 | parts | Store charge; smoothing and timing | Series and parallel
Diodes | 1 | parts | Current flows one way; protection against reversed power | Voltage, current and resistance
Transistors as switches | 2 | parts | Switch a motor or a lamp from a small signal | LEDs and current limiting; Diodes
Pull-up resistors | 0.5 | parts | Keep an input from floating | Digital inputs and outputs; Resistors and color codes
Microcontroller setup | 2 | code | Install the tools, upload blink, open the serial monitor | Breadboards
Digital inputs and outputs | 2 | code | Set pins high and low; read a switch | Microcontroller setup; LEDs and current limiting
Debounce a button | 1 | code | Ignore the chatter of a mechanical switch | Pull-up resistors
Analog input | 1 | code | Read a voltage with the analog-to-digital converter | Voltage dividers; Microcontroller setup
PWM | 1 | code | Dim an LED or set a motor's speed with pulses | Digital inputs and outputs
Serial communication (I2C) | 2 | code | Two wires and addresses, and libraries for sensors and screens | Digital inputs and outputs
` },
{ id: 'bike', name: 'Bicycle repair', cat: 'Making & home', text: `
Do your own bike tune-up | 3 | tune-up | Clean, adjust and check a bike so it rides quietly and stops well | Adjust rim or disc brakes; Index the rear derailleur; Clean and lube the chain; True a wheel; Pre-ride safety check; Fix a flat; Adjust headset and bearings; Replace a chain; Saddle and handlebar fit; Pedals
Parts of a bike | 0.5 | basics | Frame, fork, headset, drivetrain, brakes, wheels and contact points |
Basic bike tools | 0.5 | basics | Hex keys, tire levers, a pump, a chain checker and a multi-tool |
Torque and bolts | 0.5 | basics | Snug is not as tight as possible; use a torque wrench on carbon | Basic bike tools
Pre-ride safety check | 0.5 | basics | Air, brakes, chain, and quick releases closed | Tire pressure; Parts of a bike
Tire pressure | 0.5 | wheels | Read the sidewall, use a gauge, Presta and Schrader valves |
Remove and install a wheel | 0.5 | wheels | Quick releases and thru-axles, and the rear wheel around the chain | Parts of a bike; Basic bike tools
Fix a flat | 1 | wheels | Find the cause, patch or replace the tube, seat the tire | Remove and install a wheel; Tire pressure
Spoke tension | 1 | wheels | How spokes keep a wheel round and straight | Parts of a bike
True a wheel | 2 | wheels | Find a wobble and pull it straight with a spoke wrench | Spoke tension; Remove and install a wheel
Clean a bike | 1 | drivetrain | Degrease the drivetrain, wash the frame, dry it and look it over | Basic bike tools
Clean and lube the chain | 0.5 | drivetrain | Wipe it, a drop on each roller, wipe again | Clean a bike
Chain wear | 0.5 | drivetrain | Measure stretch with a checker and know when to replace it | Basic bike tools
Replace a chain | 1 | drivetrain | Size it, break it with a tool, join it with a quick link | Chain wear; Clean and lube the chain
How a derailleur works | 0.5 | drivetrain | Cable tension, the limit screws and the B-screw | Parts of a bike
Set limit screws | 1 | drivetrain | Keep the chain from falling off either end | How a derailleur works
Index the rear derailleur | 1 | drivetrain | Turn the barrel adjuster until every gear shifts cleanly | Set limit screws; Shifter cables
Cable cutting | 0.5 | cables | Clean cuts, ferrules and end caps | Basic bike tools
Shifter cables | 1 | cables | Replace and route a shift cable and its housing | How a derailleur works; Cable cutting
How brakes work | 0.5 | brakes | Rim brakes, mechanical discs and hydraulic discs | Parts of a bike
Brake pads | 0.5 | brakes | Check the wear and replace the pads | How brakes work
Brake cables | 1 | brakes | Tension and replace a brake cable | How brakes work; Cable cutting
Adjust rim or disc brakes | 1 | brakes | Center the caliper, set the pad gap, get a firm lever | Brake pads; Brake cables
Adjust headset and bearings | 1 | bearings | Find play in the headset and the hubs and take it out | Torque and bolts; Parts of a bike
Saddle and handlebar fit | 1 | fit | Saddle height and setback, and the reach to the bars | Torque and bolts
Pedals | 0.5 | fit | The left pedal threads backward; grease the threads | Torque and bolts
` },
{ id: 'money', name: 'Personal finance', cat: 'Life', text: `
A solid financial footing | 4 | plan | A budget you follow, savings for surprises, no costly debt, and investing for later | Emergency fund; Pay off high-interest debt; Invest for retirement; A budget that works; Insurance basics; Sinking funds; Protect your accounts; Net worth
Net worth | 0.5 | plan | What you own minus what you owe, checked once a year | Track your spending
Track your spending | 1 | budget | One month of every expense, sorted into categories |
Income after tax | 0.5 | budget | Gross versus net pay, and what comes out of a paycheck |
A budget that works | 2 | budget | Give each dollar a job: needs, wants and saving | Track your spending; Income after tax
Checking and savings accounts | 0.5 | banking | Fees, high-yield savings, and deposit insurance |
Automate savings | 0.5 | saving | Move money on payday, before you can spend it | A budget that works; Checking and savings accounts
Emergency fund | 3 | saving | Three to six months of expenses in a savings account | Automate savings
Sinking funds | 0.5 | saving | Save monthly for yearly bills, gifts and repairs | A budget that works
How interest works | 1 | basics | Simple and compound interest, APR and APY |
Taxes basics | 1 | basics | Brackets, deductions, credits and filing | Income after tax
Credit cards | 1 | credit | Grace periods, paying in full, and what the minimum payment costs | How interest works
Credit scores | 1 | credit | What builds and hurts a score, and how to check yours for free | Credit cards
Student and car loans | 1 | debt | Terms, rates, and whether to pay them off early | How interest works
Pay off high-interest debt | 4 | debt | The avalanche or the snowball, and no new debt | A budget that works; Credit cards; Student and car loans
Stocks and bonds | 1 | investing | What you own, how each earns, and their risks | How interest works
Index funds | 1 | investing | Own the whole market cheaply; expense ratios | Stocks and bonds
Risk and diversification | 1 | investing | Don't keep it all in one place; your time horizon | Stocks and bonds
Asset allocation | 1 | investing | A mix of stocks and bonds that fits your age and your nerves | Risk and diversification; Index funds
Fees that add up | 0.5 | investing | How a 1 percent fee eats a large share of growth over decades | Index funds; How interest works
Compound growth over time | 0.5 | investing | Why starting ten years earlier can double the result | How interest works
Retirement accounts | 1 | investing | 401(k), IRA, Roth or traditional, and the employer match | Income after tax; Taxes basics
Invest for retirement | 3 | investing | Contribute regularly to low-cost funds and leave them alone | Retirement accounts; Asset allocation; Fees that add up; Compound growth over time; Emergency fund; Pay off high-interest debt
Insurance basics | 1 | protect | Health, renter's or home, auto, and when life insurance matters | A budget that works
Scams and fraud | 0.5 | protect | Urgency, gift cards and links: how to spot and stop them |
Protect your accounts | 0.5 | protect | Strong passwords, two-factor sign-in, and freezing your credit | Credit scores; Scams and fraud
` },
{ id: 'firstaid', name: 'First aid', cat: 'Life', text: `
Ready to help in an emergency | 2 | ready | Know what to do first, what to do next, and when to hand over | Take a certified course; Practice with scenarios; A first aid kit
Take a certified course | 8 | ready | A hands-on class with a recognized certificate, renewed every two years | Hands-only CPR; Using an AED; Choking: adults; Severe bleeding; The recovery position
Practice with scenarios | 2 | ready | Talk through what you would do at home, at work and on the road | Take a certified course; Heart attack and stroke signs; Allergic reactions; Asthma attacks; Seizures; Head injuries; Burns; Sprains and fractures; Heat and cold emergencies; CPR for children and infants; Choking: children and infants
A first aid kit | 0.5 | ready | What to keep at home and in the car, and checking the dates | Minor cuts and scrapes
Scene safety | 0.5 | first steps | Look for traffic, fire, electricity or other danger before you go near |
Calling emergency services | 0.5 | first steps | What to say: where you are, what happened, how many people are hurt |
Consent and reassurance | 0.5 | first steps | Ask before helping, stay calm, and say what you are doing |
Gloves and hygiene | 0.5 | first steps | Barriers, hand washing, and protecting yourself |
Checking responsiveness | 0.5 | assess | How to tell whether someone responds to your voice and touch | Scene safety
Checking breathing | 0.5 | assess | How to check for normal breathing, as taught in class | Checking responsiveness
The recovery position | 1 | assess | Turning someone who is breathing onto their side, practiced with a partner | Checking breathing
Hands-only CPR | 2 | life support | Chest compressions as taught in class, practiced on a manikin | Checking breathing; Calling emergency services
Rescue breaths | 1 | life support | Breaths with a barrier device as part of full CPR, from a class | Hands-only CPR; Gloves and hygiene
Using an AED | 1 | life support | Where to find one, and following its spoken prompts | Hands-only CPR
CPR for children and infants | 2 | life support | How CPR differs with age and size, from a class | Rescue breaths
Choking: adults | 1 | life support | Recognizing choking and the steps taught in class | Checking responsiveness; Consent and reassurance
Choking: children and infants | 1 | life support | The different steps for small bodies | Choking: adults
Severe bleeding | 1 | injuries | Pressure, and how tourniquets are used, from a bleeding-control class | Gloves and hygiene; Calling emergency services
Minor cuts and scrapes | 0.5 | injuries | Clean, cover, and watch for signs of infection | Gloves and hygiene
Burns | 0.5 | injuries | Cooling a burn and when it needs a doctor | Minor cuts and scrapes
Sprains and fractures | 1 | injuries | Support and keep still; when to get help | Consent and reassurance
Head injuries | 0.5 | injuries | Warning signs after a knock to the head | Checking responsiveness
Shock | 0.5 | illness | Recognizing shock and keeping someone warm and still | Severe bleeding
Allergic reactions | 1 | illness | Signs of a severe reaction and helping with an auto-injector | Calling emergency services; Consent and reassurance
Asthma attacks | 0.5 | illness | Helping someone sit up and use their own inhaler | Consent and reassurance
Heart attack and stroke signs | 1 | illness | The warning signs, and the FAST check for stroke | Calling emergency services
Seizures | 0.5 | illness | Keeping someone safe from injury and timing the seizure | Scene safety; The recovery position
Heat and cold emergencies | 1 | outdoors | Heat exhaustion, heatstroke and hypothermia | Shock
` }
  ];
  T.forEach(t => { t.text = t.text.trim(); });
  (typeof module === 'object' && module.exports ? module.exports = T : window.__prereqTrails = T);
})();
