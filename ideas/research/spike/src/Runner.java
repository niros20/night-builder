import java.util.*;
import java.util.function.*;

/**
 * Tiny test runner: runs every test against a solution class (via reflection)
 * and prints a per-question report. This is the shape of the data the AI hint
 * prompt will receive as {test_results}.
 * Usage: java Runner Reference   |   java Runner WrongStudent
 */
public class Runner {
    static int pass = 0, fail = 0;

    static void check(String q, String name, Supplier<Object> actual, Object expected) {
        String got;
        try { got = String.valueOf(actual.get()); }
        catch (Throwable t) { got = "EXCEPTION " + t.getClass().getSimpleName(); }
        boolean ok = got.equals(String.valueOf(expected));
        if (ok) pass++; else fail++;
        System.out.printf("%s  %-14s %-28s expected=%-12s got=%s%n", ok ? "PASS" : "FAIL", q, name, expected, got);
    }

    static Node<Integer> list(int... v) {
        Node<Integer> h = null;
        for (int i = v.length - 1; i >= 0; i--) h = new Node<>(v[i], h);
        return h;
    }
    static String str(Node<Integer> h) {
        if (h == null) return "null";
        StringBuilder sb = new StringBuilder();
        for (Node<Integer> p = h; p != null; p = p.getNext()) sb.append(p.getValue()).append(p.hasNext() ? "->" : "");
        return sb.toString();
    }
    /** Values listed top-first, like the question text. */
    static Stack<Integer> stack(int... topFirst) {
        Stack<Integer> s = new Stack<>();
        for (int i = topFirst.length - 1; i >= 0; i--) s.push(topFirst[i]);
        return s;
    }

    @SuppressWarnings("unchecked")
    public static void main(String[] a) throws Exception {
        Class<?> c = Class.forName(a.length > 0 ? a[0] : "Reference");
        var lr = c.getMethod("longestRise", int[].class);
        var ip = c.getMethod("isPal", String.class);
        var ed = c.getMethod("evenDigitsSum", int.class);
        var rd = c.getMethod("removeDups", Node.class);
        var is = c.getMethod("isSorted", Stack.class);
        Function<Throwable, RuntimeException> wrap = t -> new RuntimeException(t.getCause() != null ? t.getCause() : t);

        System.out.println("== " + c.getName() + " ==");
        for (Object[] t : new Object[][]{{new int[]{1,2,3,1,2}, 3}, {new int[]{5,4,3}, 1}, {new int[]{}, 0}, {new int[]{1,1,2}, 2}})
            check("longestRise", Arrays.toString((int[]) t[0]), () -> { try { return lr.invoke(null, t[0]); } catch (Exception e) { throw wrap.apply(e); } }, t[1]);
        for (Object[] t : new Object[][]{{"ab ba", true}, {"abc", false}, {"", true}, {"a b a", true}, {"a bba", true}})
            check("isPal", "\"" + t[0] + "\"", () -> { try { return ip.invoke(null, t[0]); } catch (Exception e) { throw wrap.apply(e); } }, t[1]);
        for (int[] t : new int[][]{{2468, 20}, {135, 0}, {0, 0}, {1234, 6}})
            check("evenDigitsSum", String.valueOf(t[0]), () -> { try { return ed.invoke(null, t[0]); } catch (Exception e) { throw wrap.apply(e); } }, t[1]);
        for (Object[] t : new Object[][]{{list(1,1,2,3,3), "1->2->3"}, {null, "null"}, {list(4,4,4), "4"}})
            check("removeDups", str((Node<Integer>) t[0]), () -> { try { return str((Node<Integer>) rd.invoke(null, t[0])); } catch (Exception e) { throw wrap.apply(e); } }, t[1]);
        for (Object[] t : new Object[][]{{new int[]{1,2,5}, true}, {new int[]{3,1}, false}, {new int[]{}, true}}) {
            Stack<Integer> s = stack((int[]) t[0]);
            String before = s.dump();
            check("isSorted", "top-first " + Arrays.toString((int[]) t[0]), () -> { try { return is.invoke(null, s); } catch (Exception e) { throw wrap.apply(e); } }, t[1]);
            check("isSorted", "  stack restored?", () -> s.dump(), before);
        }
        System.out.printf("TOTAL: %d passed, %d failed%n", pass, fail);
    }
}
