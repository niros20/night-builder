import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.regex.*;

/**
 * "Paper mode" for compile errors (run 18).
 * The bagrut exam 899271 is written on paper, with no compiler. This turns javac's English errors into
 * short Hebrew explanations, focused on the mistakes that a compiler would catch but paper does not:
 * java.util habits (peek, size, add, poll, .next) instead of the Unit4 classes, missing ;, missing return...
 *
 *   java -cp out-tools Explain javac-errors.txt
 *
 * Compiled on its own (it does not depend on the student's code), so it works even when nothing else compiles.
 */
public class Explain {
    static final Pattern HEAD = Pattern.compile("^(?:.*[/\\\\])?([^/\\\\]+\\.java):(\\d+): error: (.*)$");
    static final Pattern SYM_METHOD = Pattern.compile("symbol:\\s+method (\\w+)\\(");
    static final Pattern SYM_VAR = Pattern.compile("symbol:\\s+variable (\\w+)");
    static final Pattern SYM_CLASS = Pattern.compile("symbol:\\s+class (\\w+)");
    static final Pattern LOC_TYPE = Pattern.compile("location:.*?(?:of type |class )(\\w+)");
    static final Pattern PRIVATE = Pattern.compile("^(\\w+) has private access in (\\w+)");

    /** Unit4 class -> (wrong name -> what to write instead). */
    static final Map<String, Map<String, String>> FIX = new HashMap<>();
    static void fix(String cls, String wrong, String right) { FIX.computeIfAbsent(cls, k -> new HashMap<>()).put(wrong, right); }
    static {
        String noSize = "אין פעולת גודל במחלקה הזאת. סופרים בלולאה, ומחזירים את האיברים בעזרת מבנה עזר";
        for (String w : new String[]{"peek", "peekLast", "lastElement", "firstElement"}) fix("Stack", w, "`top()`");
        fix("Stack", "empty", "`isEmpty()`");
        fix("Stack", "add", "`push(x)`");
        fix("Stack", "size", noSize);
        fix("Stack", "length", noSize);
        for (String w : new String[]{"add", "offer", "enqueue", "push", "addLast"}) fix("Queue", w, "`insert(x)`");
        for (String w : new String[]{"poll", "dequeue", "pop", "removeFirst"}) fix("Queue", w, "`remove()`");
        for (String w : new String[]{"peek", "element", "front", "getFirst", "top"}) fix("Queue", w, "`head()`");
        fix("Queue", "empty", "`isEmpty()`");
        fix("Queue", "size", noSize);
        fix("Queue", "length", noSize);
        for (String w : new String[]{"next", "getLink"}) fix("Node", w, "`getNext()`");
        for (String w : new String[]{"getInfo", "getData", "value", "data", "info", "get"}) fix("Node", w, "`getValue()`");
        for (String w : new String[]{"setInfo", "setData"}) fix("Node", w, "`setValue(x)`");
        fix("Node", "setLink", "`setNext(n)`");
        for (String w : new String[]{"left", "getLeftSon"}) fix("BinNode", w, "`getLeft()`");
        for (String w : new String[]{"right", "getRightSon"}) fix("BinNode", w, "`getRight()`");
        for (String w : new String[]{"getInfo", "getData", "value", "data", "info"}) fix("BinNode", w, "`getValue()`");
        fix("BinNode", "setInfo", "`setValue(x)`");
    }
    static final Map<String, String> FIELD = Map.of(
        "next", "`getNext()` / `setNext(n)`", "value", "`getValue()` / `setValue(x)`",
        "left", "`getLeft()` / `setLeft(t)`", "right", "`getRight()` / `setRight(t)`", "items", "פעולות המחלקה בלבד");

    static String explain(String msg, List<String> detail) {
        String all = String.join("\n", detail);
        Matcher m;
        if (msg.startsWith("cannot find symbol")) {
            Matcher t = LOC_TYPE.matcher(all);
            String type = t.find() ? t.group(1) : "";
            if ((m = SYM_METHOD.matcher(all)).find() || (m = SYM_VAR.matcher(all)).find()) {
                String name = m.group(1);
                Map<String, String> f = FIX.get(type);
                if (f != null && f.containsKey(name)) {
                    String r = f.get(name);
                    return r.startsWith("`") ? "ב-" + type + " של הבחינה אין `" + name + "`. כותבים " + r + "."
                                             : "`" + name + "`: " + r + ".";
                }
                if (FIX.containsKey(type)) return "ב-" + type + " של הבחינה אין `" + name + "`. בדוק את רשימת הפעולות של המחלקה (QUESTIONS.md, למעלה).";
                return "`" + name + "` לא מוגדר כאן. שגיאת כתיב, משתנה שלא הוגדר, או משתנה שהוגדר בתוך בלוק אחר ({ }).";
            }
            if ((m = SYM_CLASS.matcher(all)).find()) {
                String c = m.group(1);
                if (Set.of("ArrayList", "LinkedList", "List", "HashMap", "Map", "Deque", "ArrayDeque").contains(c))
                    return "`" + c + "` הוא מ-java.util. בשאלות האלה (כמו בבחינה) עובדים עם המחלקות של יחידה 4: Stack, Queue, Node, BinNode, ומערך אם צריך.";
                return "המחלקה `" + c + "` לא קיימת. שגיאת כתיב או אות גדולה/קטנה (Stack, Queue, Node, BinNode).";
            }
        }
        if ((m = PRIVATE.matcher(msg)).find()) {
            String f = FIELD.getOrDefault(m.group(1), "הפעולות של המחלקה");
            return "אי אפשר לגשת ישר לשדה `" + m.group(1) + "` של " + m.group(2) + ". כותבים " + f + ".";
        }
        if (msg.equals("';' expected")) return "חסר `;` בסוף השורה (או לפניה).";
        if (msg.equals("')' expected") || msg.startsWith("')' or ','")) return "סוגריים `( )` לא נסגרו.";
        if (msg.equals("reached end of file while parsing")) return "חסר `}` לסגירה. ספור סוגריים מסולסלים.";
        if (msg.startsWith("class, interface, enum") || msg.equals("illegal start of expression") || msg.equals("illegal start of type"))
            return "יש `}` מיותר או חסר לפני השורה הזאת, ולכן הקוד \"יצא\" מהפעולה.";
        if (msg.equals("missing return statement"))
            return "יש מסלול שבו הפעולה מסתיימת בלי `return`. בדרך כלל אחרי הלולאה, או ב-else שלא נכתב.";
        if (msg.startsWith("variable ") && msg.contains("might not have been initialized"))
            return "משתנה בלי ערך התחלתי. תן לו ערך כשאתה מגדיר אותו (למשל `int count = 0;`).";
        if (msg.startsWith("variable ") && msg.contains("is already defined"))
            return "הגדרת את אותו משתנה פעמיים. בפעם השנייה בלי הטיפוס (בלי `int`).";
        if (msg.equals("unreachable statement")) return "שורה אחרי `return` (או אחרי לולאה אינסופית) לא תרוץ אף פעם.";
        if (msg.startsWith("incompatible types: possible lossy conversion from double to int"))
            return "חילוק או Math נותנים double. אם צריך int, המר: `(int) x`.";
        if (msg.startsWith("incompatible types: unexpected return value"))
            return "הפעולה מוגדרת `void` ולא מחזירה ערך. מחק את הערך מה-return, או שנה את הטיפוס.";
        if (msg.startsWith("incompatible types: missing return value"))
            return "`return;` ריק בפעולה שצריכה להחזיר ערך.";
        if (msg.startsWith("incompatible types: int cannot be converted to boolean"))
            return "בתנאי כתבת `=` (השמה). להשוואה כותבים `==`.";
        if (msg.startsWith("incompatible types")) return "טיפוס לא מתאים: " + msg.substring("incompatible types: ".length()) + ". בדוק מה הפעולה מחזירה ומה המשתנה.";
        if (msg.startsWith("bad operand types for binary operator"))
            return "פעולה בין טיפוסים שלא מתאימים (למשל `Node` ו-`int`). כנראה חסר `.getValue()`.";
        if (msg.endsWith("cannot be dereferenced"))
            return "קראת לפעולה על מספר (int). רק לאובייקט יש פעולות. כנראה המשתנה הוא כבר הערך ולא החוליה.";
        if (msg.startsWith("non-static") && msg.contains("static context"))
            return "קריאה לפעולה בלי `static` מתוך פעולה `static`. בשאלות האלה כל הפעולות `public static`.";
        if (msg.startsWith("method ") && msg.contains("cannot be applied to given types"))
            return "קראת לפעולה עם מספר או סוג פרמטרים לא נכון. השווה לכותרת הפעולה.";
        if (msg.startsWith("unclosed string literal")) return "מחרוזת שלא נסגרה ב-`\"`.";
        if (msg.equals("'else' without 'if'")) return "`else` בלי `if` לפניו. בדרך כלל `;` מיותר אחרי ה-if או סוגריים מסולסלים חסרים.";
        return null;
    }

    static boolean isSyntax(String m) {
        return m.endsWith("expected") || m.startsWith("reached end of file") || m.startsWith("illegal start")
            || m.startsWith("class, interface, enum") || m.startsWith("unclosed") || m.equals("'else' without 'if'");
    }

    public static void main(String[] a) throws Exception {
        System.setOut(new java.io.PrintStream(new java.io.FileOutputStream(java.io.FileDescriptor.out), true, "UTF-8"));
        List<String> lines = Files.readAllLines(Paths.get(a[0]), StandardCharsets.UTF_8);
        List<String[]> errs = new ArrayList<>();   // file, line, msg, code
        List<List<String>> details = new ArrayList<>();
        for (String ln : lines) {
            if (ln.startsWith("Picked up")) continue;
            Matcher h = HEAD.matcher(ln);
            if (h.matches()) { errs.add(new String[]{h.group(1), h.group(2), h.group(3), null}); details.add(new ArrayList<>()); }
            else if (!errs.isEmpty()) {
                List<String> d = details.get(details.size() - 1);
                if (errs.get(errs.size() - 1)[3] == null && !ln.isBlank() && !ln.trim().startsWith("symbol") && !ln.trim().equals("^"))
                    errs.get(errs.size() - 1)[3] = ln.trim();
                d.add(ln);
            }
        }
        if (errs.isEmpty()) { lines.forEach(System.out::println); return; }
        List<String> out = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        int known = 0;
        List<Integer> order = new ArrayList<>();
        for (int i = 0; i < errs.size(); i++) order.add(i);
        // javac reports by stage (syntax, names, flow), not by line: show them in reading order.
        order.sort(Comparator.comparing((Integer i) -> errs.get(i)[0]).thenComparingInt(i -> Integer.parseInt(errs.get(i)[1])));
        for (int i : order) {
            String[] e = errs.get(i);
            String x = explain(e[2], details.get(i));
            if (!seen.add(e[0] + ":" + e[1] + ":" + (x != null ? x : e[2]))) continue;
            if (x != null) known++;
            out.add("• " + e[0] + " שורה " + e[1] + ": " + (x != null ? x : "(" + e[2] + ")"));
            if (e[3] != null) out.add("    " + e[3]);
        }
        int n = seen.size();
        System.out.println("הקוד לא מתקמפל: " + (n == 1 ? "שגיאה אחת" : n + " שגיאות") + ". על דף אין קומפיילר שיתפוס אותן, אז שווה לשים לב:");
        System.out.println();
        out.forEach(System.out::println);
        System.out.println();
        System.out.println("(" + known + " מתוך " + n + " הוסברו. תקן מהראשונה: שגיאה אחת גוררת לפעמים אחרות.)");
        if (errs.stream().allMatch(e -> isSyntax(e[2])))
            System.out.println("שים לב: אלה שגיאות כתיבה (סוגריים, ;). רק אחרי שתתקן אותן הקומפיילר יבדוק שמות של פעולות וטיפוסים, אז ייתכן שיופיעו שגיאות נוספות.");
    }
}
