import java.lang.reflect.*;
import java.util.*;
import java.util.function.*;

/**
 * Runs the 15 questions against a solution class (by method name, via reflection).
 * Every input is built fresh for each test, and "unchanged afterwards" is checked too.
 * Output: one line per test (question, case, expected, got): the {test_results} for hints.
 * Usage: java Bank Solution | java Bank WrongStudent | java Bank WrongStudent --summary
 */
public class Bank {
    static Class<?> sol;
    static int pass = 0, fail = 0;
    static final Map<String, int[]> perQ = new LinkedHashMap<>();
    static boolean quiet = false;

    static Object call(String name, Object... args) {
        for (Method m : sol.getMethods())
            if (m.getName().equals(name) && m.getParameterCount() == args.length) {
                try { return m.invoke(null, args); }
                catch (InvocationTargetException e) { throw new RuntimeException(e.getCause()); }
                catch (IllegalAccessException e) { throw new RuntimeException(e); }
            }
        throw new RuntimeException("missing method " + name);
    }
    static void check(String q, String name, Supplier<Object> actual, Object expected) {
        String got;
        try { got = String.valueOf(actual.get()); }
        catch (Throwable t) {
            Throwable c = t; while (c.getCause() != null) c = c.getCause();
            got = c.getMessage() != null && c.getMessage().startsWith("missing method") ? "MISSING METHOD" : "EXCEPTION " + c.getClass().getSimpleName();
        }
        boolean ok = got.equals(String.valueOf(expected));
        if (ok) pass++; else fail++;
        perQ.computeIfAbsent(q, k -> new int[2])[ok ? 0 : 1]++;
        if (!quiet) System.out.printf("%s  %-13s %-34s expected=%-14s got=%s%n", ok ? "PASS" : "FAIL", q, name, expected, got);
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

    /** Fixed hints (no AI), one per question; shown only for questions that failed. Same text as QUESTIONS.md. */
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
        Map.entry("Q15 countAtLevel", "לפי ההגדרה, מה צריך להחזיר כש-k=0?"));

    @SuppressWarnings("unchecked")
    public static void main(String[] a) throws Exception {
        // Hebrew hints: print UTF-8 whatever the console's default is.
        System.setOut(new java.io.PrintStream(new java.io.FileOutputStream(java.io.FileDescriptor.out), true, "UTF-8"));
        sol = Class.forName(a.length > 0 ? a[0] : "Solution");
        quiet = Arrays.asList(a).contains("--summary");
        if (!quiet) System.out.println("== " + sol.getName() + " ==");

        // Q1 stackSize
        for (int[] v : new int[][]{{4, 7, 1}, {}, {5}}) {
            Stack<Integer> s = stack(v); String before = s.dump();
            check("Q1 stackSize", Arrays.toString(v), () -> call("stackSize", s), v.length);
            check("Q1 stackSize", "  stack unchanged?", s::dump, before);
        }
        // Q2 removeAll
        { Stack<Integer> s = stack(2, 5, 2, 7, 2); check("Q2 removeAll", "top-first [2,5,2,7,2] x=2", () -> { call("removeAll", s, 2); return s.dump(); }, stack(5, 7).dump()); }
        { Stack<Integer> s = stack(1, 3); check("Q2 removeAll", "x not in stack", () -> { call("removeAll", s, 9); return s.dump(); }, stack(1, 3).dump()); }
        { Stack<Integer> s = stack(4, 4); check("Q2 removeAll", "all removed", () -> { call("removeAll", s, 4); return s.dump(); }, "[]"); }
        // Q3 isBalanced
        for (Object[] c : new Object[][]{{"(a[b]{c})", true}, {"(]", false}, {"((", false}, {"", true}, {")(", false}, {"{[()()]}", true}})
            check("Q3 isBalanced", "\"" + c[0] + "\"", () -> call("isBalanced", c[0]), c[1]);
        // Q4 queueSize
        for (int[] v : new int[][]{{3, 9, 2, 8}, {}}) {
            Queue<Integer> q = queue(v); String before = q.dump();
            check("Q4 queueSize", Arrays.toString(v), () -> call("queueSize", q), v.length);
            check("Q4 queueSize", "  queue unchanged?", q::dump, before);
        }
        // Q5 queueMax
        for (Object[] c : new Object[][]{{new int[]{3, 9, 2}, 9}, {new int[]{-5, -2, -8}, -2}, {new int[]{7}, 7}}) {
            Queue<Integer> q = queue((int[]) c[0]); String before = q.dump();
            check("Q5 queueMax", Arrays.toString((int[]) c[0]), () -> call("queueMax", q), c[1]);
            check("Q5 queueMax", "  queue unchanged?", q::dump, before);
        }
        // Q6 mergeSorted
        check("Q6 mergeSorted", "[1,4,9] + [2,3,10,12]", () -> ((Queue<?>) call("mergeSorted", queue(1, 4, 9), queue(2, 3, 10, 12))).dump(), "[1, 2, 3, 4, 9, 10, 12]");
        check("Q6 mergeSorted", "[] + [5,6]", () -> ((Queue<?>) call("mergeSorted", queue(), queue(5, 6))).dump(), "[5, 6]");
        check("Q6 mergeSorted", "[2,2] + [2]", () -> ((Queue<?>) call("mergeSorted", queue(2, 2), queue(2))).dump(), "[2, 2, 2]");
        // Q7 listLength
        check("Q7 listLength", "1->2->3", () -> call("listLength", list(1, 2, 3)), 3);
        check("Q7 listLength", "null (empty)", () -> call("listLength", (Object) null), 0);
        // Q8 countOf
        check("Q8 countOf", "5->1->5->5 x=5", () -> call("countOf", list(5, 1, 5, 5), 5), 3);
        check("Q8 countOf", "null x=5", () -> call("countOf", null, 5), 0);
        check("Q8 countOf", "1->2 x=7", () -> call("countOf", list(1, 2), 7), 0);
        // Q9 insertSorted
        check("Q9 insertSorted", "1->4->9 x=5", () -> str((Node<Integer>) call("insertSorted", list(1, 4, 9), 5)), "1->4->5->9");
        check("Q9 insertSorted", "4->9 x=1 (new head)", () -> str((Node<Integer>) call("insertSorted", list(4, 9), 1)), "1->4->9");
        check("Q9 insertSorted", "1->4 x=8 (at the end)", () -> str((Node<Integer>) call("insertSorted", list(1, 4), 8)), "1->4->8");
        check("Q9 insertSorted", "null x=3", () -> str((Node<Integer>) call("insertSorted", null, 3)), "3");
        // Q10 reverseList
        check("Q10 reverseList", "1->2->3", () -> str((Node<Integer>) call("reverseList", list(1, 2, 3))), "3->2->1");
        check("Q10 reverseList", "null", () -> str((Node<Integer>) call("reverseList", (Object) null)), "null");
        check("Q10 reverseList", "7", () -> str((Node<Integer>) call("reverseList", list(7))), "7");
        // Q11 countNodes
        check("Q11 countNodes", "tree A (6 nodes)", () -> call("countNodes", treeA()), 6);
        check("Q11 countNodes", "null", () -> call("countNodes", (Object) null), 0);
        check("Q11 countNodes", "left chain of 3", () -> call("countNodes", chain()), 3);
        // Q12 height
        check("Q12 height", "tree A", () -> call("height", treeA()), 2);
        check("Q12 height", "single node", () -> call("height", leaf(5)), 0);
        check("Q12 height", "null", () -> call("height", (Object) null), -1);
        // Q13 sumLeaves
        check("Q13 sumLeaves", "tree A (1+6+14)", () -> call("sumLeaves", treeA()), 21);
        check("Q13 sumLeaves", "left chain (only 1 is a leaf)", () -> call("sumLeaves", chain()), 1);
        // Q14 isBST
        check("Q14 isBST", "tree A", () -> call("isBST", treeA()), true);
        check("Q14 isBST", "tree B (9 under 3, left of 8)", () -> call("isBST", treeB()), false);
        check("Q14 isBST", "null", () -> call("isBST", (Object) null), true);
        // Q15 countAtLevel
        check("Q15 countAtLevel", "tree A k=0", () -> call("countAtLevel", treeA(), 0), 1);
        check("Q15 countAtLevel", "tree A k=2", () -> call("countAtLevel", treeA(), 2), 3);
        check("Q15 countAtLevel", "tree A k=5", () -> call("countAtLevel", treeA(), 5), 0);

        if (quiet) for (var e : perQ.entrySet()) System.out.printf("%-17s %s (%d/%d)%n", e.getKey(), e.getValue()[1] == 0 ? "OK  " : "FAIL", e.getValue()[0], e.getValue()[0] + e.getValue()[1]);
        boolean anyFail = false;
        for (var e : perQ.entrySet()) if (e.getValue()[1] > 0) {
            if (!anyFail) { System.out.println("-- רמזים --"); anyFail = true; }
            System.out.println(e.getKey() + ": " + HINTS.getOrDefault(e.getKey(), ""));
        }
        System.out.printf("TOTAL: %d passed, %d failed%n", pass, fail);
        System.exit(fail == 0 ? 0 : 1);
    }
}
