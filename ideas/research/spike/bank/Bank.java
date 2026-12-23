import java.lang.reflect.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.*;

/**
 * Runs the 22 questions against a solution class (by method name, via reflection).
 * Every input is built fresh for each test, and "unchanged afterwards" is checked too.
 *
 * Hints (no AI): each test can carry its own hint, so the hint matches the case that failed,
 * not only the question. Some failures are more basic than any case and get their own hint:
 * a missing method, a method not written yet, an endless loop (2 s limit), endless recursion.
 * A crash (null, empty structure) keeps the case hint and adds a line about the crash.
 *
 * Usage:
 *   java Bank Solution                      one line per test, then the hints
 *   java Bank MyAnswers --summary           one line per question
 *   java Bank MyAnswers --html report.html  also writes a results page (Hebrew, RTL, no internet needed)
 *   java Bank MyAnswers --hints             machine-readable: question, case, hint kind (used by check.sh)
 */
public class Bank {
    static Class<?> sol;
    static boolean quiet = false;
    static final long TIME_LIMIT_MS = 2000;

    /** One test result. kind: pass | wrong | missing | notwritten | timeout | recursion | crash */
    record R(String q, String name, String expected, String got, boolean ok, String kind, String hint, String src) {}
    static final List<R> results = new ArrayList<>();

    static ExecutorService pool = newPool();
    static ExecutorService newPool() {
        return Executors.newSingleThreadExecutor(r -> { Thread t = new Thread(null, r, "student", 64L << 20); t.setDaemon(true); return t; });
    }

    static Object call(String name, Object... args) {
        for (Method m : sol.getMethods())
            if (m.getName().equals(name) && m.getParameterCount() == args.length) {
                try { return m.invoke(null, args); }
                catch (InvocationTargetException e) { throw new RuntimeException(e.getCause()); }
                catch (IllegalAccessException e) { throw new RuntimeException(e); }
                catch (NullPointerException e) { throw new RuntimeException(new NoSuchMethodException("not static " + name)); }
            }
        // Not found: suggest a near name (other capitalisation) or the same name with another number of parameters.
        String near = "";
        for (Method m : sol.getMethods())
            if (m.getDeclaringClass() == sol && (m.getName().equalsIgnoreCase(name) && !m.getName().equals(name) || m.getName().equals(name)))
                near = m.getName() + "/" + m.getParameterCount();
        throw new RuntimeException(new NoSuchMethodException("missing " + name + "/" + args.length + (near.isEmpty() ? "" : " near " + near)));
    }

    static Throwable root(Throwable t) { while (t.getCause() != null && t.getCause() != t) t = t.getCause(); return t; }

    static void check(String q, String name, Supplier<Object> actual, Object expected) { check(q, name, actual, expected, null); }
    /** "Unchanged afterwards?" only means something if the call itself ran: otherwise it inherits the call's failure. */
    static void checkAfter(String q, String name, Supplier<Object> actual, Object expected, String caseHint) {
        R last = results.get(results.size() - 1);
        if (Set.of("missing", "notwritten", "timeout", "recursion").contains(last.kind())) {
            results.add(new R(q, name, String.valueOf(expected), "(לא נבדק)", false, last.kind(), last.hint(), last.src()));
            if (!quiet) System.out.printf("SKIP  %-17s %-34s (the call above did not run)%n", q, name);
        } else check(q, name, actual, expected, caseHint);
    }
    static void check(String q, String name, Supplier<Object> actual, Object expected, String caseHint) {
        String exp = String.valueOf(expected), got, kind, near = "";
        Future<Object> f = pool.submit(actual::get);
        try {
            got = String.valueOf(f.get(TIME_LIMIT_MS, TimeUnit.MILLISECONDS));
            kind = got.equals(exp) ? "pass" : "wrong";
        } catch (TimeoutException e) {
            f.cancel(true); pool.shutdownNow(); pool = newPool(); // the stuck thread is a daemon: it dies with the run
            got = "TIMEOUT"; kind = "timeout";
        } catch (InterruptedException e) {
            got = "INTERRUPTED"; kind = "crash";
        } catch (ExecutionException e) {
            Throwable c = root(e);
            if (c instanceof NoSuchMethodException) { got = "MISSING METHOD"; kind = "missing"; near = c.getMessage().contains(" near ") ? c.getMessage().substring(c.getMessage().indexOf(" near ") + 6) : ""; }
            else if (c instanceof UnsupportedOperationException) { got = "NOT WRITTEN"; kind = "notwritten"; }
            else if (c instanceof StackOverflowError) { got = "StackOverflowError"; kind = "recursion"; }
            else { got = "EXCEPTION " + c.getClass().getSimpleName(); kind = "crash"; }
        }
        boolean ok = kind.equals("pass");
        String hint = ok ? "" : hintFor(q, kind, got, caseHint, near);
        // Where the hint came from (check.sh compares this): case | question, +crash; or the basic failure kind.
        String src = ok ? "" : kind.equals("wrong") || kind.equals("crash") ? (caseHint != null ? "case" : "question") + (kind.equals("crash") ? "+crash" : "") : kind + (near.isEmpty() ? "" : "~near");
        results.add(new R(q, name, exp, got, ok, kind, hint, src));
        if (!quiet) System.out.printf("%s  %-17s %-34s expected=%-14s got=%s%n", ok ? "PASS" : "FAIL", q, name, exp, got);
    }

    static String hintFor(String q, String kind, String got, String caseHint, String near) {
        String method = q.substring(q.indexOf(' ') + 1);
        String base = caseHint != null ? caseHint : HINTS.getOrDefault(q, "");
        switch (kind) {
            case "missing": {
                if (!near.isEmpty()) {
                    String[] n = near.split("/");
                    return n[0].equals(method) ? "הפעולה " + method + " נמצאה, אבל עם " + n[1] + " פרמטרים. בדוק כמה פרמטרים יש לה בשאלה."
                            : "לא נמצאה פעולה בשם " + method + ", אבל יש " + n[0] + ". ב-Java אותיות גדולות וקטנות הן שמות שונים.";
                }
                return "לא נמצאה פעולה בשם " + method + " עם מספר הפרמטרים שבשאלה. בדוק את השם (אותיות גדולות/קטנות), את מספר הפרמטרים, ושהיא public static.";
            }
            case "notwritten": return "הפעולה עוד לא נכתבה (היא זורקת UnsupportedOperationException מהתבנית).";
            case "timeout": return "הפעולה לא הסתיימה תוך 2 שניות: כנראה לולאה אינסופית. בכל סיבוב, משהו מתקדם? (p = p.getNext(), הוצאה מהמבנה, i++)";
            case "recursion": return "רקורסיה שלא נעצרת (StackOverflowError). מה תנאי העצירה, וכל קריאה רקורסיבית באמת מתקרבת אליו?";
            case "crash": {
                String why = got.contains("NullPointerException") ? "הפעולה נפלה על null: קראת לפעולה (כמו getNext או getValue) על משתנה שהוא null. איפה זה יכול לקרות?"
                        : got.contains("IndexOutOfBounds") || got.contains("NoSuchElement") ? "הפעולה ניסתה להוציא או לקרוא איבר ממבנה ריק. בדקת isEmpty לפני pop/remove/top/head?"
                        : got.contains("ClassCast") ? "המרה לא נכונה בין טיפוסים. מה הטיפוס שהפעולה מחזירה לפי השאלה?"
                        : "הפעולה זרקה חריגה (" + got.replace("EXCEPTION ", "") + ").";
                return base.isEmpty() ? why : base + " " + why;
            }
            default: return base;
        }
    }

    // ---- builders (values listed the way the question text lists them) ----
    static Stack<Integer> stack(int... topFirst) { Stack<Integer> s = new Stack<>(); for (int i = topFirst.length - 1; i >= 0; i--) s.push(topFirst[i]); return s; }
    static Queue<Integer> queue(int... frontFirst) { Queue<Integer> q = new Queue<>(); for (int v : frontFirst) q.insert(v); return q; }
    static Node<Integer> list(int... v) { Node<Integer> h = null; for (int i = v.length - 1; i >= 0; i--) h = new Node<>(v[i], h); return h; }
    static String str(Node<Integer> h) {
        if (h == null) return "null";
        StringBuilder sb = new StringBuilder(); int guard = 0;
        for (Node<Integer> p = h; p != null && guard++ < 100; p = p.getNext()) sb.append(p.getValue()).append(p.hasNext() ? "->" : "");
        return sb.toString();
    }
    static BinNode<Integer> t(BinNode<Integer> l, int v, BinNode<Integer> r) { return new BinNode<>(l, v, r); }
    static BinNode<Integer> leaf(int v) { return new BinNode<>(v); }
    /** Sample trees. A: 8 / (3 / 1, 6) , (10 / -, 14). B: same shape, 9 under 3 (deep BST violation). */
    static BinNode<Integer> treeA() { return t(t(leaf(1), 3, leaf(6)), 8, t(null, 10, leaf(14))); }
    static BinNode<Integer> treeB() { return t(t(leaf(1), 3, leaf(9)), 8, t(null, 10, leaf(14))); }
    static BinNode<Integer> chain() { return t(t(t(null, 1, null), 2, null), 3, null); } // a "list" going left

    static String inorder(BinNode<Integer> t) { if (t == null) return ""; return (inorder(t.getLeft()) + " " + t.getValue() + " " + inorder(t.getRight())).trim().replaceAll(" +", " "); }
    static String shape(BinNode<Integer> t) {
        if (t == null) return "-";
        if (!t.hasLeft() && !t.hasRight()) return String.valueOf(t.getValue());
        return t.getValue() + "(" + shape(t.getLeft()) + "," + shape(t.getRight()) + ")";
    }

    /** Question titles for the results page (Hebrew, same as QUESTIONS.md). */
    static final Map<String, String> TITLES = Map.ofEntries(
        Map.entry("Q1 stackSize", "כמה איברים במחסנית (והמחסנית לא משתנה)"),
        Map.entry("Q2 removeAll", "מחיקת כל המופעים של x מהמחסנית"),
        Map.entry("Q3 isBalanced", "האם הסוגריים מאוזנים"),
        Map.entry("Q4 queueSize", "כמה איברים בתור (והתור לא משתנה)"),
        Map.entry("Q5 queueMax", "הערך הגדול ביותר בתור"),
        Map.entry("Q6 mergeSorted", "מיזוג שני תורים ממוינים"),
        Map.entry("Q7 listLength", "אורך רשימה מקושרת"),
        Map.entry("Q8 countOf", "כמה פעמים x מופיע ברשימה"),
        Map.entry("Q9 insertSorted", "הכנסה לרשימה ממוינת"),
        Map.entry("Q10 reverseList", "היפוך רשימה במקום"),
        Map.entry("Q11 countNodes", "מספר הצמתים בעץ"),
        Map.entry("Q12 height", "גובה עץ"),
        Map.entry("Q13 sumLeaves", "סכום העלים"),
        Map.entry("Q14 isBST", "האם עץ חיפוש בינארי"),
        Map.entry("Q15 countAtLevel", "כמה צמתים ברמה k"),
        Map.entry("Q16 reverseStack", "היפוך מחסנית במקום"),
        Map.entry("Q17 removeFirst", "מחיקת המופע הראשון של x מרשימה"),
        Map.entry("Q18 isSortedQueue", "האם התור ממוין (והתור לא משתנה)"),
        Map.entry("Q19 countGreater", "כמה צמתים גדולים מ-x (בכל עץ בינארי)"),
        Map.entry("Q20 mirror", "שיקוף עץ במקום"),
        Map.entry("Q21 preorder", "סריקה תחילית (preorder) של עץ"),
        Map.entry("Q22 reverseQueue", "היפוך תור ברקורסיה"));

    /** Topics marked X in the 2027 focus document (meyda.education.gov.il/files/portal_talmidim/mikud/2027/computer.pdf, read 23.12.2026):
     *  stack (chapter 3) and binary search tree. Still in the bank, but marked, so a student can skip them for 2027. */
    static final Set<String> OUT_2027 = Set.of("Q1 stackSize", "Q2 removeAll", "Q3 isBalanced", "Q16 reverseStack", "Q14 isBST");

    /** Fallback hint per question, used when the failing test has no hint of its own. Same text as QUESTIONS.md. */
    static final Map<String, String> HINTS = Map.ofEntries(
        Map.entry("Q1 stackSize", "אחרי שהפעולה סיימה, מה נשאר ב-s? איפה שמרת את מה שהוצאת?"),
        Map.entry("Q2 removeAll", "השמה לפרמטר משנה רק את המשתנה המקומי. איך מחזירים איברים לתוך המחסנית של הקורא?"),
        Map.entry("Q3 isBalanced", "נסה את \"((\". מה נשאר במחסנית כשהלולאה נגמרת?"),
        Map.entry("Q4 queueSize", "אחרי שהפעולה סיימה, מה נשאר בתור? ובאיזה סדר צריך להחזיר?"),
        Map.entry("Q5 queueMax", "מה אם כל המספרים שליליים? מאיזה ערך כדאי להתחיל?"),
        Map.entry("Q6 mergeSorted", "כשאחד התורים התרוקן, מה קורה לאיברים שנשארו בשני?"),
        Map.entry("Q7 listLength", "מה קורה כש-head הוא null? בדוק את תנאי הלולאה."),
        Map.entry("Q8 countOf", "החוליה האחרונה נבדקה? מה התנאי כש-p היא האחרונה?"),
        Map.entry("Q9 insertSorted", "מה אם x קטן מכל האיברים? מי יהיה הראש החדש, ומה הפעולה מחזירה?"),
        Map.entry("Q10 reverseList", "אחרי ההיפוך, החוליה ש-head מצביע עליה נמצאת איפה?"),
        Map.entry("Q11 countNodes", "הצומת הנוכחי עצמו נספר? גם כשיש לו ילדים?"),
        Map.entry("Q12 height", "מה הפעולה מחזירה לצומת יחיד? לפי ההגדרה צריך 0."),
        Map.entry("Q13 sumLeaves", "עלה = אין לו אף ילד. || או &&?"),
        Map.entry("Q14 isBST", "צומת יכול להיות גדול מאביו ועדיין בתת-העץ השמאלי של הסבא. מה צריך להעביר לרקורסיה?"),
        Map.entry("Q15 countAtLevel", "לפי ההגדרה, מה צריך להחזיר כש-k=0?"),
        Map.entry("Q16 reverseStack", "העברה למחסנית עזר אחת ובחזרה מחזירה את אותו סדר. כמה העברות צריך כדי שהסדר יתהפך במחסנית של הקורא?"),
        Map.entry("Q17 removeFirst", "מה אם x נמצא בחוליה הראשונה? מי הראש החדש, ומה הפעולה מחזירה?"),
        Map.entry("Q18 isSortedQueue", "מצאת שהתור לא ממוין ויצאת מהפעולה. מה קרה לאיברים שכבר הוצאו לתור העזר?"),
        Map.entry("Q19 countGreater", "זה לא בהכרח עץ חיפוש: צומת גדול מ-x יכול להיות גם משמאל. צריך לבדוק את שני תתי-העצים תמיד."),
        Map.entry("Q20 mirror", "אחרי t.setLeft(...), מה t.getLeft() מחזיר? שמור את הילד במשתנה לפני שמשנים."),
        Map.entry("Q21 preorder", "תחילית = קודם הצומת עצמו, אחר כך כל השמאלי, ואז כל הימני. באיזה סדר חיברת?"),
        Map.entry("Q22 reverseQueue", "ברקורסיה: מוציאים איבר, הופכים את השאר, ורק אז מכניסים אותו. מה עשית לפני הקריאה ומה אחריה?"));

    // Shared case hints.
    static final String H_UNCHANGED_STACK = "הספירה נכונה, אבל המחסנית של הקורא השתנתה. איפה שמרת את מה שהוצאת, והחזרת אותו?";
    static final String H_UNCHANGED_QUEUE = "התשובה נכונה, אבל התור של הקורא השתנה. העבר לתור עזר והחזר, ושים לב לסדר.";
    static final String H_EMPTY_STACK = "מחסנית ריקה: התשובה צריכה להיות 0, בלי pop על מחסנית ריקה.";

    @SuppressWarnings("unchecked")
    public static void main(String[] a) throws Exception {
        // Hebrew hints: print UTF-8 whatever the console's default is.
        System.setOut(new java.io.PrintStream(new java.io.FileOutputStream(java.io.FileDescriptor.out), true, "UTF-8"));
        List<String> args = Arrays.asList(a);
        sol = Class.forName(a.length > 0 && !a[0].startsWith("--") ? a[0] : "Solution");
        boolean hintsMode = args.contains("--hints");
        quiet = args.contains("--summary") || hintsMode;
        int hi = args.indexOf("--html");
        String htmlPath = hi >= 0 && hi + 1 < a.length ? a[hi + 1] : null;
        if (!quiet) System.out.println("== " + sol.getName() + " ==");

        // Q1 stackSize
        for (int[] v : new int[][]{{4, 7, 1}, {}, {5}}) {
            Stack<Integer> s = stack(v); String before = s.dump();
            check("Q1 stackSize", Arrays.toString(v), () -> call("stackSize", s), v.length, v.length == 0 ? H_EMPTY_STACK : null);
            checkAfter("Q1 stackSize", "  stack unchanged?", s::dump, before, H_UNCHANGED_STACK);
        }
        // Q2 removeAll
        { Stack<Integer> s = stack(2, 5, 2, 7, 2); check("Q2 removeAll", "top-first [2,5,2,7,2] x=2", () -> { call("removeAll", s, 2); return s.dump(); }, stack(5, 7).dump(), null); }
        { Stack<Integer> s = stack(1, 3); check("Q2 removeAll", "x not in stack", () -> { call("removeAll", s, 9); return s.dump(); }, stack(1, 3).dump(),
                "כש-x לא במחסנית, היא צריכה לצאת בדיוק כמו שנכנסה, באותו סדר. מה הפעולה עושה לסדר?"); }
        { Stack<Integer> s = stack(4, 4); check("Q2 removeAll", "all removed", () -> { call("removeAll", s, 4); return s.dump(); }, "[]",
                "כשכל האיברים הם x, המחסנית צריכה להישאר ריקה. בדוק את תנאי הלולאה כשהמחסנית מתרוקנת."); }
        // Q3 isBalanced
        for (Object[] c : new Object[][]{
                {"(a[b]{c})", true, "מחרוזת תקינה נפסלה. תווים שאינם סוגריים לא צריכים להשפיע. האם הם נכנסים למחסנית?"},
                {"(]", false, "כשמגיע סוגר, בודקים שהוא מתאים לסוג הפותח שבראש המחסנית, לא רק שיש פותח כלשהו."},
                {"((", false, null},
                {"", true, "מחרוזת ריקה מאוזנת. מה הפעולה מחזירה כשאין אף תו?"},
                {")(", false, "סוגר שמגיע כשהמחסנית ריקה: מה צריך להחזיר, ומה קורה אם קוראים ל-pop?"},
                {"{[()()]}", true, "קינון עמוק נפסל. אחרי שסוגר מתאים, הוצאת את הפותח מהמחסנית?"}})
            check("Q3 isBalanced", "\"" + c[0] + "\"", () -> call("isBalanced", c[0]), c[1], (String) c[2]);
        // Q4 queueSize
        for (int[] v : new int[][]{{3, 9, 2, 8}, {}}) {
            Queue<Integer> q = queue(v); String before = q.dump();
            check("Q4 queueSize", Arrays.toString(v), () -> call("queueSize", q), v.length, v.length == 0 ? "תור ריק: התשובה 0, בלי remove על תור ריק." : null);
            checkAfter("Q4 queueSize", "  queue unchanged?", q::dump, before, H_UNCHANGED_QUEUE);
        }
        // Q5 queueMax
        for (Object[] c : new Object[][]{{new int[]{3, 9, 2}, 9, "המקסימום לא נכון. בכל איבר, משווים ל-max ומעדכנים רק כשהוא גדול יותר?"},
                {new int[]{-5, -2, -8}, -2, null}, {new int[]{7}, 7, "תור של איבר אחד: המקסימום הוא האיבר הזה."}}) {
            Queue<Integer> q = queue((int[]) c[0]); String before = q.dump();
            check("Q5 queueMax", Arrays.toString((int[]) c[0]), () -> call("queueMax", q), c[1], (String) c[2]);
            checkAfter("Q5 queueMax", "  queue unchanged?", q::dump, before, H_UNCHANGED_QUEUE);
        }
        // Q6 mergeSorted
        check("Q6 mergeSorted", "[1,4,9] + [2,3,10,12]", () -> ((Queue<?>) call("mergeSorted", queue(1, 4, 9), queue(2, 3, 10, 12))).dump(), "[1, 2, 3, 4, 9, 10, 12]", null);
        check("Q6 mergeSorted", "[] + [5,6]", () -> ((Queue<?>) call("mergeSorted", queue(), queue(5, 6))).dump(), "[5, 6]",
                "כשהתור הראשון ריק מההתחלה, כל האיברים בשני צריכים להגיע לתוצאה.");
        check("Q6 mergeSorted", "[2,2] + [2]", () -> ((Queue<?>) call("mergeSorted", queue(2, 2), queue(2))).dump(), "[2, 2, 2]",
                "ערכים שווים בשני התורים: אף אחד מהם לא צריך ללכת לאיבוד. מה קורה כש-a.head() == b.head()?");
        // Q7 listLength
        check("Q7 listLength", "1->2->3", () -> call("listLength", list(1, 2, 3)), 3, "האורך יוצא לא נכון. החוליה הראשונה והאחרונה נספרות?");
        check("Q7 listLength", "null (empty)", () -> call("listLength", (Object) null), 0, null);
        // Q8 countOf
        check("Q8 countOf", "5->1->5->5 x=5", () -> call("countOf", list(5, 1, 5, 5), 5), 3, null);
        check("Q8 countOf", "null x=5", () -> call("countOf", null, 5), 0, "רשימה ריקה (null): התשובה 0. בודקים את p לפני p.getValue()?");
        check("Q8 countOf", "1->2 x=7", () -> call("countOf", list(1, 2), 7), 0, "x לא ברשימה בכלל, והתשובה לא 0. מתי בדיוק מגדילים את המונה?");
        // Q9 insertSorted
        check("Q9 insertSorted", "1->4->9 x=5", () -> str((Node<Integer>) call("insertSorted", list(1, 4, 9), 5)), "1->4->5->9",
                "הכנסה באמצע: עוצרים בחוליה שלפני המקום החדש, ואז מחברים שני קישורים. באיזה סדר?");
        check("Q9 insertSorted", "4->9 x=1 (new head)", () -> str((Node<Integer>) call("insertSorted", list(4, 9), 1)), "1->4->9", null);
        check("Q9 insertSorted", "1->4 x=8 (at the end)", () -> str((Node<Integer>) call("insertSorted", list(1, 4), 8)), "1->4->8",
                "מה אם x גדול מכולם? הלולאה צריכה לעצור בחוליה האחרונה, לא לעבור אותה.");
        check("Q9 insertSorted", "null x=3", () -> str((Node<Integer>) call("insertSorted", null, 3)), "3",
                "רשימה ריקה: התוצאה היא חוליה אחת עם x. מה הפעולה מחזירה כש-head הוא null?");
        // Q10 reverseList
        check("Q10 reverseList", "1->2->3", () -> str((Node<Integer>) call("reverseList", list(1, 2, 3))), "3->2->1", null);
        check("Q10 reverseList", "null", () -> str((Node<Integer>) call("reverseList", (Object) null)), "null", "רשימה ריקה: ההיפוך שלה הוא null.");
        check("Q10 reverseList", "7", () -> str((Node<Integer>) call("reverseList", list(7))), "7", "רשימה של חוליה אחת: ההיפוך הוא אותה חוליה, וה-next שלה null.");
        // Q11 countNodes
        check("Q11 countNodes", "tree A (6 nodes)", () -> call("countNodes", treeA()), 6, null);
        check("Q11 countNodes", "null", () -> call("countNodes", (Object) null), 0, "עץ ריק: 0 צמתים. זה גם תנאי העצירה של הרקורסיה.");
        check("Q11 countNodes", "left chain of 3", () -> call("countNodes", chain()), 3, "צומת עם ילד אחד בלבד: הוא עצמו נספר, וגם הילד.");
        // Q12 height
        check("Q12 height", "tree A", () -> call("height", treeA()), 2, "בעץ A יש 3 רמות (0, 1, 2), אז הגובה 2. בדוק מה מחזירים לעץ ריק.");
        check("Q12 height", "single node", () -> call("height", leaf(5)), 0, null);
        check("Q12 height", "null", () -> call("height", (Object) null), -1, "לפי ההגדרה, עץ ריק בגובה -1. מה הפעולה מחזירה כש-t הוא null?");
        // Q13 sumLeaves
        check("Q13 sumLeaves", "tree A (1+6+14)", () -> call("sumLeaves", treeA()), 21,
                "בעץ A העלים הם 1, 6, 14. צומת עם ילד אחד (כמו 10) הוא לא עלה. || או &&?");
        check("Q13 sumLeaves", "left chain (only 1 is a leaf)", () -> call("sumLeaves", chain()), 1, null);
        // Q14 isBST
        check("Q14 isBST", "tree A", () -> call("isBST", treeA()), true, "עץ A הוא עץ חיפוש תקין ונפסל. אולי אחת ההשוואות הפוכה, או שהגבולות קשוחים מדי?");
        check("Q14 isBST", "tree B (9 under 3, left of 8)", () -> call("isBST", treeB()), false, null);
        check("Q14 isBST", "null", () -> call("isBST", (Object) null), true, "עץ ריק הוא עץ חיפוש. מה מחזירים כש-t הוא null?");
        // Q15 countAtLevel
        check("Q15 countAtLevel", "tree A k=0", () -> call("countAtLevel", treeA(), 0), 1, null);
        check("Q15 countAtLevel", "tree A k=2", () -> call("countAtLevel", treeA(), 2), 3, "ברמה 2 של עץ A יש 3 צמתים: 1, 6, 14 (ל-10 אין ילד שמאלי). בודקים שהצומת קיים (לא null) לפני שסופרים אותו? ובכל ירידה k קטן ב-1?");
        check("Q15 countAtLevel", "tree A k=5", () -> call("countAtLevel", treeA(), 5), 0, "רמה עמוקה מהעץ: 0. מה קורה כשהרקורסיה מגיעה ל-null לפני ש-k הגיע ל-0?");

        // Q16 reverseStack
        { Stack<Integer> s = stack(1, 2, 3); check("Q16 reverseStack", "top-first [1,2,3]", () -> { call("reverseStack", s); return s.dump(); }, stack(3, 2, 1).dump(), null); }
        { Stack<Integer> s = stack(); check("Q16 reverseStack", "empty", () -> { call("reverseStack", s); return s.dump(); }, "[]", "מחסנית ריקה נשארת ריקה, בלי pop על מחסנית ריקה."); }
        { Stack<Integer> s = stack(5, 6); check("Q16 reverseStack", "top-first [5,6]", () -> { call("reverseStack", s); return s.dump(); }, stack(6, 5).dump(),
                "בסוף, 6 צריך להיות בראש של המחסנית של הקורא. השמה s = ... לא משנה את המחסנית שלו."); }
        // Q17 removeFirst
        check("Q17 removeFirst", "1->5->2->5 x=5", () -> str((Node<Integer>) call("removeFirst", list(1, 5, 2, 5), 5)), "1->2->5",
                "רק המופע הראשון נמחק. אחרי שמחקת, עוצרים?");
        check("Q17 removeFirst", "5->1 x=5 (head)", () -> str((Node<Integer>) call("removeFirst", list(5, 1), 5)), "1", null);
        check("Q17 removeFirst", "1->2 x=9 (not found)", () -> str((Node<Integer>) call("removeFirst", list(1, 2), 9)), "1->2",
                "x לא ברשימה: הרשימה חוזרת כמו שהיא. מה הלולאה עושה כשהיא מגיעה לסוף?");
        check("Q17 removeFirst", "1->2 x=2 (last)", () -> str((Node<Integer>) call("removeFirst", list(1, 2), 2)), "1",
                "מחיקת החוליה האחרונה: ה-next של החוליה שלפניה צריך להיות null.");
        check("Q17 removeFirst", "null x=1", () -> str((Node<Integer>) call("removeFirst", null, 1)), "null", "רשימה ריקה: מחזירים null.");
        // Q18 isSortedQueue
        for (Object[] c : new Object[][]{{new int[]{1, 3, 3, 8}, true, "תור ממוין (עם ערכים שווים) נפסל. שכנים שווים מותרים: < או <=?"},
                {new int[]{4, 9, 2, 7}, false, "9 ואחריו 2: התור לא ממוין. משווים כל איבר לזה שלפניו?"},
                {new int[]{}, true, "תור ריק נחשב ממוין."}}) {
            Queue<Integer> q = queue((int[]) c[0]); String before = q.dump();
            check("Q18 isSortedQueue", Arrays.toString((int[]) c[0]), () -> call("isSortedQueue", q), c[1], (String) c[2]);
            checkAfter("Q18 isSortedQueue", "  queue unchanged?", q::dump, before, null);
        }
        // Q19 countGreater
        check("Q19 countGreater", "tree A x=7", () -> call("countGreater", treeA(), 7), 3, "בעץ A גדולים מ-7: 8, 10, 14. כל צומת נבדק פעם אחת?");
        check("Q19 countGreater", "tree B x=8 (9 is on the left)", () -> call("countGreater", treeB(), 8), 3, null);
        check("Q19 countGreater", "null x=0", () -> call("countGreater", null, 0), 0, "עץ ריק: 0.");
        // Q20 mirror
        check("Q20 mirror", "tree A, inorder after", () -> { BinNode<Integer> r = treeA(); call("mirror", r); return inorder(r); }, "14 10 8 6 3 1", null);
        check("Q20 mirror", "left chain -> right chain", () -> { BinNode<Integer> r = chain(); call("mirror", r); return shape(r); }, "3(-,2(-,1))",
                "שרשרת שמאלית צריכה להפוך לשרשרת ימנית. אחרי השיקוף, מה יש בצד שמאל של 3?");
        check("Q20 mirror", "null", () -> { call("mirror", (Object) null); return "ok"; }, "ok", "עץ ריק: אין מה לשקף. בודקים null לפני getLeft()?");

        // Q21 preorder
        check("Q21 preorder", "tree A", () -> call("preorder", treeA()), "8 3 1 6 10 14", null);
        check("Q21 preorder", "left chain", () -> call("preorder", chain()), "3 2 1", "בשרשרת שמאלית הסדר התחילי הוא 3 2 1: הצומת לפני הילדים שלו.");
        check("Q21 preorder", "null", () -> call("preorder", (Object) null), "", "עץ ריק: מחרוזת ריקה, בלי רווחים ובלי \"null\".");
        // Q22 reverseQueue
        { Queue<Integer> q = queue(1, 2, 3, 4); check("Q22 reverseQueue", "[1,2,3,4]", () -> { call("reverseQueue", q); return q.dump(); }, "[4, 3, 2, 1]", null); }
        { Queue<Integer> q = queue(); check("Q22 reverseQueue", "empty", () -> { call("reverseQueue", q); return q.dump(); }, "[]", "תור ריק: זה תנאי העצירה. בודקים isEmpty לפני remove?"); }
        { Queue<Integer> q = queue(7); check("Q22 reverseQueue", "[7]", () -> { call("reverseQueue", q); return q.dump(); }, "[7]", "תור של איבר אחד נשאר כמו שהוא."); }

        // ---- per question: status + the hint of the FIRST failing test ----
        Map<String, List<R>> byQ = new LinkedHashMap<>();
        for (R r : results) byQ.computeIfAbsent(r.q(), k -> new ArrayList<>()).add(r);
        int passTests = (int) results.stream().filter(R::ok).count(), failTests = results.size() - passTests;
        if (hintsMode) {
            for (var e : byQ.entrySet()) {
                R first = e.getValue().stream().filter(r -> !r.ok()).findFirst().orElse(null);
                if (first == null) continue;
                System.out.println("HINT\t" + e.getKey() + "\t" + first.name().trim() + "\t" + first.src());
            }
        } else {
            if (quiet) for (var e : byQ.entrySet()) {
                long ok = e.getValue().stream().filter(R::ok).count();
                System.out.printf("%-17s %s (%d/%d)%s%n", e.getKey(), ok == e.getValue().size() ? "OK  " : "FAIL", ok, e.getValue().size(), OUT_2027.contains(e.getKey()) ? "  [לא במיקוד 2027]" : "");
            }
            boolean any = false; List<String> notWritten = new ArrayList<>();
            for (var e : byQ.entrySet()) {
                R first = e.getValue().stream().filter(r -> !r.ok()).findFirst().orElse(null);
                if (first == null) continue;
                if (first.kind().equals("notwritten")) { notWritten.add(e.getKey().split(" ")[0]); continue; }
                if (!any) { System.out.println("-- רמזים (לפי הבדיקה הראשונה שנכשלה בכל שאלה) --"); any = true; }
                System.out.println(e.getKey() + " [" + first.name().trim() + "]: " + first.hint());
            }
            if (!notWritten.isEmpty()) System.out.println("עוד לא נכתבו (" + notWritten.size() + "): " + String.join(", ", notWritten));
        }
        if (htmlPath != null) { Files.writeString(Path.of(htmlPath), html(byQ), StandardCharsets.UTF_8); if (!hintsMode) System.out.println("Results page: " + htmlPath); }
        if (!hintsMode) System.out.printf("TOTAL: %d passed, %d failed%n", passTests, failTests);
        System.exit(failTests == 0 ? 0 : 1);
    }

    // ---- results page ----
    static String esc(String s) { return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;"); }
    /** Escaped Hebrew text with every Latin/code token isolated as LTR, so "head?" does not become "?head" in RTL. */
    static String rtl(String s) {
        return esc(s).replaceAll("([A-Za-z][A-Za-z0-9_.()/=\\[\\]-]*[A-Za-z0-9_)\\]]|[A-Za-z])", "<bdi dir=\"ltr\">$1</bdi>");
    }

    static String html(Map<String, List<R>> byQ) {
        int qOk = 0, qNot = 0;
        for (var rs : byQ.values()) {
            if (rs.stream().allMatch(R::ok)) qOk++;
            else if (rs.stream().allMatch(r -> r.kind().equals("notwritten") || r.kind().equals("missing"))) qNot++;
        }
        int total = byQ.size(), qFail = total - qOk - qNot;
        StringBuilder b = new StringBuilder();
        b.append("<!DOCTYPE html>\n<html lang=\"he\" dir=\"rtl\"><head><meta charset=\"utf-8\">")
         .append("<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><title>תוצאות: ").append(esc(sol.getName())).append("</title><style>")
         .append(":root{--ok:#1a7f37;--bad:#b42318;--mute:#667085;--line:#e4e7ec;--bg:#f8f9fb}")
         .append("*{box-sizing:border-box}body{margin:0;font-family:system-ui,'Segoe UI',Arial,sans-serif;background:var(--bg);color:#101828;line-height:1.5}")
         .append("main{max-width:860px;margin:0 auto;padding:20px 16px 48px}h1{font-size:1.4rem;margin:0 0 4px}.sub{color:var(--mute);margin:0 0 16px}")
         .append(".bar{display:flex;height:12px;border-radius:6px;overflow:hidden;background:var(--line);margin:8px 0 6px}.bar span{display:block}")
         .append(".legend{display:flex;gap:16px;flex-wrap:wrap;font-size:.9rem;color:var(--mute);margin-bottom:20px}")
         .append(".q{background:#fff;border:1px solid var(--line);border-radius:10px;margin:10px 0;padding:12px 14px}")
         .append(".q h2{font-size:1rem;margin:0;display:flex;gap:8px;align-items:center;flex-wrap:wrap}.tag{font-size:.75rem;padding:2px 8px;border-radius:99px;color:#fff}")
         .append(".ok .tag{background:var(--ok)}.fail .tag{background:var(--bad)}.todo .tag{background:var(--mute)}code{font-family:ui-monospace,Consolas,monospace;direction:ltr;unicode-bidi:isolate}")
         .append(".hint{margin:10px 0 0;padding:10px 12px;background:#fff8e6;border-inline-start:4px solid #f5a524;border-radius:6px}")
         .append("details summary{cursor:pointer;color:var(--mute);font-size:.9rem;margin-top:8px}.tw{overflow-x:auto}table{border-collapse:collapse;width:100%;margin-top:6px;font-size:.85rem}")
         .append("th,td{border-bottom:1px solid var(--line);padding:4px 6px;text-align:start;vertical-align:top}td.l{direction:ltr;text-align:left;font-family:ui-monospace,Consolas,monospace;overflow-wrap:anywhere;unicode-bidi:isolate}")
         .append(".out{font-size:.75rem;padding:1px 8px;border-radius:99px;border:1px dashed var(--mute);color:var(--mute)}.p{color:var(--ok)}.f{color:var(--bad);font-weight:600}footer{color:var(--mute);font-size:.8rem;margin-top:24px}")
         .append("</style></head><body><main>\n");
        b.append("<h1>תוצאות הבדיקה: <code>").append(esc(sol.getName())).append("</code></h1>\n");
        b.append("<p class=\"sub\">").append(qOk).append(" מתוך ").append(total).append(" שאלות עברו את כל הבדיקות.</p>\n");
        b.append("<div class=\"bar\" role=\"img\" aria-label=\"").append(qOk).append(" עברו, ").append(qFail).append(" עם טעות, ").append(qNot).append(" עוד לא נכתבו\">")
         .append("<span style=\"width:").append(100.0 * qOk / total).append("%;background:var(--ok)\"></span>")
         .append("<span style=\"width:").append(100.0 * qFail / total).append("%;background:var(--bad)\"></span>")
         .append("<span style=\"width:").append(100.0 * qNot / total).append("%;background:#98a2b3\"></span></div>\n");
        b.append("<div class=\"legend\"><span>✓ עברו: ").append(qOk).append("</span><span>✗ עם טעות: ").append(qFail).append("</span><span>○ עוד לא נכתבו: ").append(qNot).append("</span></div>\n");
        for (var e : byQ.entrySet()) {
            List<R> rs = e.getValue();
            long ok = rs.stream().filter(R::ok).count();
            boolean allOk = ok == rs.size();
            boolean todo = !allOk && rs.stream().allMatch(r -> r.kind().equals("notwritten") || r.kind().equals("missing"));
            String cls = allOk ? "ok" : todo ? "todo" : "fail";
            String tag = allOk ? "עברה" : todo ? (rs.get(0).kind().equals("missing") ? "לא נמצאה" : "עוד לא נכתבה") : ok + "/" + rs.size() + " בדיקות";
            String[] qm = e.getKey().split(" ", 2);
            b.append("<section class=\"q ").append(cls).append("\"><h2><span>שאלה ").append(qm[0].substring(1)).append(": ")
             .append(esc(TITLES.getOrDefault(e.getKey(), ""))).append("</span> <code>").append(esc(qm[1])).append("</code> <span class=\"tag\">").append(tag).append("</span>")
             .append(OUT_2027.contains(e.getKey()) ? " <span class=\"out\" title=\"מסומן X במסמך המיקוד של 2027 (מחסנית / עץ חיפוש)\">לא במיקוד 2027</span>" : "").append("</h2>\n");
            R first = rs.stream().filter(r -> !r.ok()).findFirst().orElse(null);
            if (todo) b.append("<p class=\"hint\">").append(rtl(first.kind().equals("missing") ? first.hint() : "עוד לא כתבת את הפעולה הזאת. כשתכתוב אותה, הרץ שוב.")).append("</p>\n");
            else if (first != null) b.append("<p class=\"hint\"><b>רמז</b> (לפי הבדיקה <code>").append(esc(first.name().trim())).append("</code>): ").append(rtl(first.hint())).append("</p>\n");
            b.append("<details").append(allOk || todo ? "" : " open").append("><summary>כל הבדיקות (").append(rs.size()).append(")</summary><div class=\"tw\"><table><thead><tr><th></th><th>מקרה</th><th>צפוי</th><th>התקבל</th></tr></thead><tbody>\n");
            for (R r : rs) b.append("<tr><td class=\"").append(r.ok() ? "p\">✓" : "f\">✗").append("</td><td class=\"l\">").append(esc(r.name().trim()))
                    .append("</td><td class=\"l\">").append(esc(r.expected())).append("</td><td class=\"l").append(r.ok() ? "" : " f").append("\">").append(esc(r.got())).append("</td></tr>\n");
            b.append("</tbody></table></div></details></section>\n");
        }
        b.append("<p class=\"sub\" style=\"margin-top:16px\"><b>לא במיקוד 2027</b>: לפי מסמך המיקוד של משרד החינוך לתשפ\"ז, מחסנית ועץ חיפוש בינארי לא ייכללו בבחינה (שאלון 899271). השאלות נשארו לתרגול; בדוק מול המורה. איך לקרוא את הטבלה: בעמודות \"צפוי\" ו\"התקבל\" מחסנית מוצגת <b>מהתחתית לראש</b> (האיבר האחרון ברשימה הוא הראש), ותור <b>מהראש לסוף</b>. בשם המקרה, <code>top-first</code> אומר שהמחסנית נבנתה מהראש.</p>\n");
        b.append("<footer>הדף נוצר במחשב שלך על ידי <code>java Bank ").append(esc(sol.getName())).append(" --html</code>. שום דבר לא נשלח לאינטרנט. הרמזים קבועים (בלי AI) ולא נותנים את הפתרון.</footer>\n");
        b.append("</main></body></html>\n");
        return b.toString();
    }
}
