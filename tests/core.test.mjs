import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, parseNumericQuantity, scaleQuantity, validateBackup, normalizeRecipe, extractRecipeImageUrl, extractRecipeMetadataFromHtml, parseRecipeText } from '../core.js';
const allergens=[['gluten'],['milk']];
const id=()=> 'generated-id';

test('recipe normalization preserves multiple categories and personal list memberships',()=>{const r=normalizeRecipe({id:'multi',name:'Soup',category:'Σούπες',categories:['Σούπες','Ορεκτικά','Σούπες'],listIds:['weekly','favorites','weekly']},allergens,id);assert.deepEqual(r.categories,['Σούπες','Ορεκτικά']);assert.deepEqual(r.listIds,['weekly','favorites']);assert.equal(r.category,'Σούπες');const legacy=normalizeRecipe({name:'Old',category:'Κρέας'},allergens,id);assert.deepEqual(legacy.categories,['Κρέας']);assert.deepEqual(legacy.listIds,[])});

test('search normalization removes accents and case',()=>{
  assert.equal(normalize('ΚΟΤΌΠΟΥΛΟ'),'κοτοπουλο');
  assert.equal(normalize('  Crème  '),'creme');
});
test('fraction scaling',()=>{
  assert.equal(scaleQuantity('1/2',2).value,'1');
  assert.equal(scaleQuantity('1 1/2',2).value,'3');
  assert.equal(scaleQuantity('½',2).value,'1');
  assert.equal(scaleQuantity('¼',2).value,'0,5');
});
test('range and unit scaling',()=>{
  assert.equal(scaleQuantity('2-3',2).value,'4–6');
  assert.equal(scaleQuantity('2-3 kg',2).value,'4–6 kg');
  assert.equal(scaleQuantity('2 kg',2).value,'4 kg');
});
test('Greek numeric conventions',()=>{
  assert.equal(scaleQuantity('1.000',2).value,'2000');
  assert.equal(scaleQuantity('1.000,5 g',2).value,'2001 g');
  assert.equal(scaleQuantity('1,5 kg',2).value,'3 kg');
});
test('free text quantities are preserved and marked unscaled',()=>{
  assert.deepEqual(scaleQuantity('as needed',2),{value:'as needed',changed:false});
  assert.deepEqual(scaleQuantity('1 can',2),{value:'2 can',changed:true});
});
test('empty and invalid quantity parsing',()=>{
  assert.equal(parseNumericQuantity(''),null);
  assert.equal(parseNumericQuantity('1/0'),null);
  assert.equal(parseNumericQuantity('one'),null);
});
test('legacy recipe migration keeps data and normalizes fields',()=>{
  const r=normalizeRecipe({id:'abc',name:'  Stifado ',time:'90 min',ingredients:[{name:'Onion',quantity:'1/2',unit:'kg'}],favorite:true},allergens,id);
  assert.equal(r.name,'Stifado');assert.equal(r.cookTime,'90 min');assert.equal(r.ingredients[0].quantity,'1/2');assert.equal(r.favorite,true);
});
test('backup validation accepts valid data and rejects duplicate IDs',()=>{
  const good={app:'ChefBook',recipes:[{id:'r1',name:'Soup',ingredients:[{name:'Water',quantity:'1',unit:'L'}]}]};
  assert.equal(validateBackup(good,allergens,id).length,1);
  assert.throws(()=>validateBackup({recipes:[{id:'r1',name:'A'},{id:'r1',name:'B'}]},allergens,id),/Duplicate id/);
});
test('backup validation rejects malformed ids and unsafe image schemes',()=>{
  assert.throws(()=>validateBackup({recipes:[{id:12,name:'Bad'}]},allergens,id),/Invalid id/);
  assert.throws(()=>validateBackup({recipes:[{id:'x',name:'Bad',photo:'data:image/svg+xml,<svg/>'}]},allergens,id),/Unsafe photo URL/);
});
test('backup validation rejects missing names and excessive ingredient arrays',()=>{
  assert.throws(()=>validateBackup({recipes:[{id:'x',name:'  '}]},allergens,id),/Invalid name/);
  assert.throws(()=>validateBackup({recipes:[{id:'x',name:'Soup',ingredients:Array.from({length:1001},()=>({name:'x'}))}]},allergens,id),/Oversized recipe/);
});


test('recipe image extraction selects a useful HTTPS image and ignores logos',()=>{
  const markdown='![Argiro logo](https://cdn.example.com/logo.png)\n![Κρέπες](https://cdn.example.com/recipes/crepes-main.webp)';
  assert.equal(extractRecipeImageUrl(markdown),'https://cdn.example.com/recipes/crepes-main.webp');
});
test('recipe image extraction recognizes the Argiro crepes image URL',()=>{
  const markdown='## Images\n![Κρέπες](https://www.argiro.gr/wp-content/uploads/2020/09/crepes-almyres-glykes-1-960x880.jpg)';
  assert.equal(extractRecipeImageUrl(markdown),'https://www.argiro.gr/wp-content/uploads/2020/09/crepes-almyres-glykes-1-960x880.jpg');
});
test('recipe image extraction rejects unsafe or absent images',()=>{
  assert.equal(extractRecipeImageUrl('![bad](http://example.com/food.jpg)'), '');
  assert.equal(extractRecipeImageUrl('No images here'), '');
});


test('Argiro-style URL text combines quantities and ingredients split across lines',()=>{
  const source=`Title: Κρέπες\n\nURL Source: https://www.argiro.gr/recipe/krepes-basiki-suntagi/\n\nMarkdown Content:\n2\nαυγά (θερμ. δωμ.)\n\n1 φλ.\nαλεύρι για όλες τις χρήσεις\n\n1 πρέζα\nζάχαρη\n\n¼ κ.γ.\nαλάτι\n\n1¼ φλ.\nγάλα φρέσκο\n\n2 κ.σ.\nβούτυρο (λιωμένο και κρύο) (40γρ.)\n\n### ΓΙΑ ΤΟ ΨΗΣΙΜΟ\n\nΛίγο\nβούτυρο\n\n### ΓΙΑ ΤΟ ΣΕΡΒΙΡΙΣΜΑ\n\nΦρέσκα φρούτα εποχής\n\n## Video\n\n[Video 3](https://www.youtube.com/watch?v=6NyaBqTCoXQ)\n## Εκτέλεση\n    1.   Σε ένα μπολ βάζουμε τα αυγά και τα χτυπάμε με το σύρμα.\n    2.   Προσθέτουμε το γάλα και το αλεύρι.\n### ΣΕΡΒΙΡΙΣΜΑ\n1. Για γλυκές κρέπες.\n## Tips\n* Λιώνετε το βούτυρο.`;
  const recipe=parseRecipeText(source,'https://www.argiro.gr/recipe/krepes-basiki-suntagi/');
  assert.equal(recipe.name,'Κρέπες');
  assert.deepEqual(recipe.ingredients.slice(0,6),[
    {quantity:'2',unit:'',name:'αυγά (θερμ. δωμ.)'},
    {quantity:'1',unit:'φλ.',name:'αλεύρι για όλες τις χρήσεις'},
    {quantity:'1',unit:'πρέζα',name:'ζάχαρη'},
    {quantity:'¼',unit:'κ.γ.',name:'αλάτι'},
    {quantity:'1¼',unit:'φλ.',name:'γάλα φρέσκο'},
    {quantity:'2',unit:'κ.σ.',name:'βούτυρο (λιωμένο και κρύο) (40γρ.)'}
  ]);
  assert.equal(recipe.ingredients[6].quantity,'Λίγο');
  assert.match(recipe.steps,/Σε ένα μπολ/);
  assert.doesNotMatch(recipe.steps,/Tips|Λιώνετε το βούτυρο/);
  assert.doesNotMatch(recipe.steps,/γλυκές κρέπες/);
});


test('plain pasted text without an ingredient heading only imports explicit bullet ingredients',()=>{
  const recipe=parseRecipeText('Τίτλος συνταγής\nΜια μικρή περιγραφή\n- 2 αυγά\n- 1 φλ. αλεύρι\nΕκτέλεση\nΑνακατεύουμε.');
  assert.deepEqual(recipe.ingredients.map(x=>[x.quantity,x.unit,x.name]),[['2','','αυγά'],['1','φλ.','αλεύρι']]);
});

test('full Argiro crepes Reader output imports only ingredients and all nine method steps',()=>{
  const source=`Title: Κρέπες

URL Source: https://www.argiro.gr/recipe/krepes-basiki-suntagi/

Markdown Content:
2
αυγά (θερμ. δωμ.)

1 φλ.
αλεύρι για όλες τις χρήσεις

1 πρέζα
ζάχαρη

¼ κ.γ.
αλάτι

1¼ φλ.
γάλα φρέσκο

2 κ.σ.
βούτυρο (λιωμένο και κρύο) (40γρ.)

### ΓΙΑ ΤΟ ΨΗΣΙΜΟ

Λίγο
βούτυρο

### ΓΙΑ ΤΟ ΣΕΡΒΙΣΜΑ

Φρέσκα φρούτα εποχής

Μέλι ή λιωμένη σοκολάτα

Ζαμπόν και τυρί ή ό,τι άλλο σας αρέσει

## Video

[Video 3](https://www.youtube.com/watch?v=6NyaBqTCoXQ)
## Εκτέλεση
    1. Σε ένα μπολ βάζουμε τα αυγά και τα χτυπάμε με το σύρμα.
    2. Προσθέτουμε το γάλα, το κοσκινισμένο αλεύρι για όλες τις χρήσεις, το βούτυρο, τη ζάχαρη και το αλάτι.
    3. Χτυπάμε καλά μέχρι να ομογενοποιηθούν τα υλικά και να σχηματιστεί ένας λείος χυλός.
    4. Αφήνουμε το [μείγμα για κρέπες](https://www.argiro.gr/ta-mistika-tis-argiros/zymi-gia-krepes/) να ξεκουραστεί για 1 ώρα.
    5. Αν ο χυλός είναι πολύ πυκνός, προσθέτουμε λίγες σταγόνες γάλα για να αραιώσει.
    6. Ζεσταίνουμε ένα αντικολλητικό τηγάνι σε μέτρια φωτιά. Αλείφουμε το καυτό σκεύος με λίγο μαλακό βούτυρο.
    7. Ρίχνουμε 1/4 του φλιτζανιού από το μείγμα και περιστρέφουμε το τηγάνι ώστε να απλωθεί ο χυλός ομοιόμορφα και να πάρει το επιθυμητό σχήμα. Όσο λιγότερο μείγμα χρησιμοποιούμε, τόσο πιο λεπτές θα είναι οι κρέπες.
    8. Ψήνουμε για 1 λεπτό από τη μία πλευρά, μέχρι η κρέπα να ξεκολλάει εύκολα. Την αναποδογυρίζουμε προσεκτικά και ψήνουμε για άλλα 30 δευτερόλεπτα από την άλλη πλευρά.
    9. Μεταφέρουμε την κρέπα σε πιάτο και συνεχίζουμε με τον ίδιο τρόπο για το υπόλοιπο μείγμα.
### ΣΕΡΒΙΣΜΑ
1. Για γλυκές κρέπες, αξίζει να τις δοκιμάσετε με σοκολάτα, μπανάνα, φρέσκα φρούτα, παγωτό κρέμα και σιρόπι σοκολάτας.
2. Για αλμυρές εκδοχές, το αποτέλεσμα είναι εξαιρετικό με τυρί, ζαμπόν, αυγό, αλλαντικά, κοτόπουλο, μανιτάρια, λαχανικά ή καλαμπόκι.
3. Εναλλακτικά, γεμίστε τις κρέπες με ό,τι σας αρέσει και ψήστε τις στον φούρνο για πιο πλούσια γεύση και εντυπωσιακό σερβίρισμα.
## Tips
* Αν θέλετε πιο χοντρές κρέπες, προσθέστε περισσότερη ποσότητα χυλού στο τηγάνι.
* Λιώνετε το βούτυρο και αφήστε το να κρυώσει.
* Όταν φτιάχνουμε μείγματα για χυλό φροντίζουμε το βούτυρο που θα χρησιμοποιήσουμε να είναι κρύο.
## TAGS
* [ΓΛΥΚΑ](https://www.argiro.gr/recipe-category/glika/)
* [ΑΛΕΥΡΙ](https://www.argiro.gr/basic-ingredient/aleuri/)
* [BRUNCH](https://www.argiro.gr/meal-type/brunch/)
* [LOW BUDGET](https://www.argiro.gr/meal-type/low-budget/)
* [ΠΡΩΙΝΟ](https://www.argiro.gr/meal-type/proino/)
* [ΣΥΝΤΑΓΕΣ ΓΙΑ ΠΑΙΔΙΑ](https://www.argiro.gr/meal-type/syntages-gia-paidia/)
* [ΓΑΛΛΙΚΗ](https://www.argiro.gr/cuisine/galliki/)
Images:
!image 1
!image 2: Argiro.gr - Argiro Barbarigou
!image 3: Κρέπες
!image 4: Τηγάνι
!image 5: Ρολό Μαρέγκας Με Κρέμα Λεμονιού Και Μαρμελάδα
!image 6: Κέικ Καρύδας Με Ανανά Χωρίς Γλουτένη
!image 7: Μπισκότα Με Φυστικοβούτυρο`;
  const recipe=parseRecipeText(source,'https://www.argiro.gr/recipe/krepes-basiki-suntagi/');
  assert.equal(recipe.name,'Κρέπες');
  assert.equal(recipe.description,'');
  assert.equal(recipe.ingredients.length,7);
  assert.deepEqual(recipe.ingredients[0],{quantity:'2',unit:'',name:'αυγά (θερμ. δωμ.)'});
  assert.deepEqual(recipe.ingredients[6],{quantity:'Λίγο',unit:'',name:'βούτυρο (για το ψήσιμο)'});
  assert.equal(recipe.steps.split('\n').length,9);
  assert.match(recipe.steps,/ξεκουραστεί για 1 ώρα/);
  assert.doesNotMatch(recipe.steps,/σερβίρισμα|χοντρές κρέπες|Λιώνετε το βούτυρο/i);
  assert.equal(recipe.category,'Γλυκά');
  assert.equal(recipe.cuisine,'Γαλλική');
  assert.deepEqual(recipe.tags,['Αλεύρι','Brunch','Low Budget','Πρωινό','Συνταγές για παιδιά']);
});

test('recipe image extraction reads Open Graph image from Jina HTML fallback',()=>{
  const html='<html><head><meta property="og:image" content="https://www.argiro.gr/wp-content/uploads/2020/09/crepes-almyres-glykes-1-960x880.jpg"><meta property="og:title" content="Κρέπες"></head></html>';
  assert.equal(extractRecipeImageUrl(html),'https://www.argiro.gr/wp-content/uploads/2020/09/crepes-almyres-glykes-1-960x880.jpg');
});

test('recipe import without a method heading uses the longest numbered block, not serving tips',()=>{
  const source=`Title: Κρέπες\nMarkdown Content:\n2\nαυγά\n1 φλ.\nαλεύρι\n## Video\n1. Πρώτο βήμα.\n2. Δεύτερο βήμα.\n3. Τρίτο βήμα.\n### ΣΕΡΒΙΣΜΑ\n1. Πρόταση γλυκιά.\n2. Πρόταση αλμυρή.\n## Tips\n* Μια συμβουλή.`;
  const recipe=parseRecipeText(source,'url');
  assert.equal(recipe.steps.split('\n').length,3);
  assert.doesNotMatch(recipe.steps,/Πρόταση|συμβουλή/);
});


test('Argiro metadata imports preparation and cooking times, not total time',()=>{
  const source=`Title: Κρέπες\n\nΜια σύντομη περιγραφή.\n\nΕύκολη\n0:25\n10 τεμάχια\n15 λεπτά\n10 λεπτά\n\n## Υλικά\n[Input] 2 αυγά\n\n## Εκτέλεση\n1. Ανακατεύουμε.\n2. Ψήνουμε.`;
  const recipe=parseRecipeText(source,'url');
  assert.equal(recipe.yield,'10 τεμάχια');
  assert.equal(recipe.prepTime,'15 λεπτά');
  assert.equal(recipe.cookTime,'10 λεπτά');
});

test('tag parser stops on Images even when the marker shares a line and rejects image captions',()=>{
  const source=`Title: Κρέπες\nMarkdown Content:\n## Εκτέλεση\n1. Ανακατεύουμε.\n## TAGS\n* [ΓΛΥΚΑ](https://example.com/sweets)\n* [ΑΛΕΥΡΙ](https://example.com/flour)\n* [BRUNCH](https://example.com/brunch) Images: !image 1\n!image 2: Argiro.gr - Argiro Barbarigou\n!image 3: Κρέπες\n!image 4: Τηγάνι`;
  const recipe=parseRecipeText(source,'url');
  assert.equal(recipe.category,'Γλυκά');
  assert.deepEqual(recipe.tags,['Αλεύρι','Brunch']);
  assert.doesNotMatch(recipe.tags.join(' '),/Images|image|Argiro|Τηγάνι|Κρέπες/);
});


test('recipe HTML JSON-LD metadata extracts yield and separate preparation and cooking durations',()=>{
  const html=`<script type="application/ld+json">{"@context":"https://schema.org","@type":"Recipe","name":"Κρέπες","recipeYield":"10 τεμάχια","prepTime":"PT15M","cookTime":"PT10M","totalTime":"PT25M"}</script>`;
  assert.deepEqual(extractRecipeMetadataFromHtml(html),{yield:'10 τεμάχια',prepTime:'15 λεπτά',cookTime:'10 λεπτά',description:'',category:'',cuisine:'',tags:[]});
});

test('recipe HTML visible metadata fallback ignores total duration and reads yield followed by prep and cook',()=>{
  const html='<html><body><h1>Κρέπες</h1><p>Εύκολη</p><p>0:25</p><h2>10 τεμάχια</h2><h2>15 λεπτά</h2><h2>10 λεπτά</h2></body></html>';
  assert.deepEqual(extractRecipeMetadataFromHtml(html),{yield:'10 τεμάχια',prepTime:'15 λεπτά',cookTime:'10 λεπτά',description:'',category:'',cuisine:'',tags:[]});
});


test('JSON-LD recipe metadata supports @graph and nested image objects',()=>{
  const html='<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},{"@type":"Recipe","name":"Soup","recipeYield":["4 portions"],"prepTime":"PT20M","cookTime":"PT1H","image":{"@type":"ImageObject","url":"https://cdn.example.com/soup.webp"}}]}</script>';
  assert.deepEqual(extractRecipeMetadataFromHtml(html),{yield:'4 portions',prepTime:'20 λεπτά',cookTime:'1 ώρα',description:'',category:'',cuisine:'',tags:[]});
  assert.equal(extractRecipeImageUrl(html),'https://cdn.example.com/soup.webp');
});

test('metadata fallback reads explicitly labelled English and Greek times',()=>{
  const html='<div>Yield: 6 servings</div><div>Prep time: 12 min</div><div>Cooking time: 35 minutes</div>';
  assert.deepEqual(extractRecipeMetadataFromHtml(html),{yield:'6 servings',prepTime:'12 min',cookTime:'35 minutes',description:'',category:'',cuisine:'',tags:[]});
  const greek='<div>Μερίδες: 4 μερίδες</div><div>Προετοιμασία: 15 λεπτά</div><div>Ψήσιμο: 25 λεπτά</div>';
  assert.deepEqual(extractRecipeMetadataFromHtml(greek),{yield:'4 μερίδες',prepTime:'15 λεπτά',cookTime:'25 λεπτά',description:'',category:'',cuisine:'',tags:[]});
});

test('metadata fallback does not mistake total time for prep and cook',()=>{
  const html='<div>Total time: 45 minutes</div><div>Serves 4</div>';
  assert.deepEqual(extractRecipeMetadataFromHtml(html),{yield:'',prepTime:'',cookTime:'',description:'',category:'',cuisine:'',tags:[]});
});


test('Argiro HTML metadata extracts the real description and TAGS taxonomy',()=>{
  const html='<html><head><meta name="description" content="Με λίγα υλικά και χωρίς κόπο, φτιάξτε τις πιο λαχταριστές κρέπες στο λεπτό."></head><body><h1>Κρέπες</h1><p>Εύκολη</p><p>0:25</p><h2>10 τεμάχια</h2><h2>15 λεπτά</h2><h2>10 λεπτά</h2><h2>Υλικά</h2><h2>TAGS</h2><a>ΓΛΥΚΑ</a><a>ΑΛΕΥΡΙ</a><a>BRUNCH</a><a>LOW BUDGET</a><a>ΠΡΩΙΝΟ</a><a>ΣΥΝΤΑΓΕΣ ΓΙΑ ΠΑΙΔΙΑ</a><a>ΓΑΛΛΙΚΗ</a><h2>Επικοινωνία</h2></body></html>';
  const metadata=extractRecipeMetadataFromHtml(html);
  assert.equal(metadata.description,'Με λίγα υλικά και χωρίς κόπο, φτιάξτε τις πιο λαχταριστές κρέπες στο λεπτό.');
  assert.equal(metadata.category,'ΓΛΥΚΑ');
  assert.equal(metadata.cuisine,'ΓΑΛΛΙΚΗ');
  assert.deepEqual(metadata.tags,['ΓΛΥΚΑ','ΑΛΕΥΡΙ','BRUNCH','LOW BUDGET','ΠΡΩΙΝΟ','ΣΥΝΤΑΓΕΣ ΓΙΑ ΠΑΙΔΙΑ','ΓΑΛΛΙΚΗ']);
});

test('JSON-LD recipe metadata includes description, category, cuisine and keywords',()=>{
  const html='<script type="application/ld+json">{"@context":"https://schema.org","@type":"Recipe","name":"Κρέπες","description":"Μια σύντομη περιγραφή.","recipeCategory":"Γλυκά","recipeCuisine":"Γαλλική","keywords":"Αλεύρι, Brunch, Πρωινό"}</script>';
  const metadata=extractRecipeMetadataFromHtml(html);
  assert.equal(metadata.description,'Μια σύντομη περιγραφή.');
  assert.equal(metadata.category,'Γλυκά');
  assert.equal(metadata.cuisine,'Γαλλική');
  assert.deepEqual(metadata.tags,['Αλεύρι','Brunch','Πρωινό']);
});


test('Argiro HTML tag extraction stops before cook-more and related recipe cards',()=>{
  const html='<html><body><h2>TAGS</h2><a>ΑΛΕΥΡΙ</a><a>BRUNCH</a><a>LOW BUDGET</a><a>ΠΡΩΙΝΟ</a><a>ΣΥΝΤΑΓΕΣ ΓΙΑ ΠΑΙΔΙΑ</a><a>ΓΑΛΛΙΚΗ</a><h2>ΜΑΓΕΙΡΕΨΕ ΑΚΟΜΑ</h2><a>Ρολό μαρέγκας με κρέμα λεμονιού και μαρμελάδα</a><a>Κέικ καρύδας με ανανά χωρίς γλουτένη</a><a>Μπισκότα με φυστικοβούτυρο</a><h2>Επικοινωνία</h2></body></html>';
  const metadata=extractRecipeMetadataFromHtml(html);
  assert.deepEqual(metadata.tags,['ΑΛΕΥΡΙ','BRUNCH','LOW BUDGET','ΠΡΩΙΝΟ','ΣΥΝΤΑΓΕΣ ΓΙΑ ΠΑΙΔΙΑ','ΓΑΛΛΙΚΗ']);
  assert.doesNotMatch(metadata.tags.join(' '),/μαρέγκας|κέικ καρύδας|φυστικοβούτυρο/i);
});


test('Akis page layout separates top execution time, ingredients, equipment and method sections',()=>{
  const source=`Title: Χοιρινό με πιλάφι στον φούρνο και σάλτσα μουστάρδας
URL Source: https://akispetretzikis.com/recipe/choirino-me-pilafi-ston-fourno-kai-saltsa-moustardas
Εκτέλεση
60’
8-10
Markdown Content:
## Υλικά
Για το χοιρινό
* [Input]2.200 γρ. χοιρινό λαιμό
* [Input]1 σκ. σκόρδο
* [Input]3 λίτρα νερό, κρύο
* [Input]αλάτι
Για το πιλάφι
* [Input]350 γρ. ρύζι καρολίνα
* [Input]1-2 κλ. θυμάρι
Για τη σάλτσα μουστάρδας
* [Input]1½ κ.σ. μουστάρδα
Για το σερβίρισμα
* [Input]φρεσκοτριμμένο πιπέρι
## Διατροφικός Πίνακας
Θερμίδες
## Εξοπλισμός
Μεγάλη κατσαρόλα
Ταψί
Για το χοιρινό
* Καθαρίζουμε το σκόρδο και το αφήνουμε στην άκρη.
* Βάζουμε το κρέας στην κατσαρόλα.
Για το πιλάφι
* Βράζουμε το ρύζι.
Για τη σάλτσα μουστάρδας
* Ανακατεύουμε τη μουστάρδα.
Για το σερβίρισμα
* Κόβουμε το κρέας και σερβίρουμε.
Χρόνος εκτέλεσης | 60
Μερίδες | 8-10
Δυσκολία | Μεσαία`;
  const recipe=parseRecipeText(source,'akis-url');
  assert.equal(recipe.ingredients.length,8);
  assert.deepEqual(recipe.ingredients[0],{quantity:'2.200',unit:'γρ.',name:'Για το χοιρινό — χοιρινό λαιμό'});
  assert.deepEqual(recipe.ingredients[3],{quantity:'',unit:'',name:'Για το χοιρινό — αλάτι'});
  assert.deepEqual(recipe.ingredients[5],{quantity:'1-2',unit:'κλ.',name:'Για το πιλάφι — θυμάρι'});
  assert.equal(recipe.steps.split('\\n').length,5);
  assert.match(recipe.steps,/Καθαρίζουμε το σκόρδο/);
  assert.match(recipe.steps,/Ανακατεύουμε τη μουστάρδα/);
  assert.doesNotMatch(recipe.steps,/60’|Μεγάλη κατσαρόλα|Θερμίδες|Για το χοιρινό/);
});

test('Akis-style recipe import keeps unquantified ingredients, subgroup context and clean numbered method steps',()=>{
  const source=`Title: Χοιρινό με πιλάφι στον φούρνο και σάλτσα μουστάρδας

URL Source: https://akispetretzikis.com/recipe/choirino-me-pilafi-ston-fourno-kai-saltsa-moustardas

Markdown Content:
Για το χοιρινό
- 2.200 γρ. χοιρινό λαιμό
- 1 σκ. σκόρδο
- αλάτι
- πιπέρι

Για το πιλάφι
- 500 γρ. ρύζι
- 1 κ.σ. ελαιόλαδο

Για τη σάλτσα μουστάρδας
- 2 κ.σ. μουστάρδα

Μέθοδος εκτέλεσης
Για το χοιρινό
- Προθερμαίνουμε τον φούρνο.
- Βάζουμε το κρέας στο ταψί.
Για το πιλάφι
- Βράζουμε το ρύζι.
- Το αφήνουμε να ξεκουραστεί.
Για τη σάλτσα μουστάρδας
- Ανακατεύουμε τη μουστάρδα.

TIP
- Σερβίρουμε αμέσως.`;
  const recipe=parseRecipeText(source,'akis-url');
  assert.equal(recipe.ingredients.length,7);
  assert.deepEqual(recipe.ingredients[0],{quantity:'2.200',unit:'γρ.',name:'Για το χοιρινό — χοιρινό λαιμό'});
  assert.deepEqual(recipe.ingredients[1],{quantity:'1',unit:'σκ.',name:'Για το χοιρινό — σκόρδο'});
  assert.deepEqual(recipe.ingredients[2],{quantity:'',unit:'',name:'Για το χοιρινό — αλάτι'});
  assert.deepEqual(recipe.ingredients[3],{quantity:'',unit:'',name:'Για το χοιρινό — πιπέρι'});
  assert.equal(recipe.steps.split('\n').length,5);
  assert.match(recipe.steps,/Προθερμαίνουμε/);
  assert.match(recipe.steps,/Ανακατεύουμε τη μουστάρδα/);
  assert.doesNotMatch(recipe.steps,/Για το χοιρινό|Σερβίρουμε αμέσως|TIP/);
});
