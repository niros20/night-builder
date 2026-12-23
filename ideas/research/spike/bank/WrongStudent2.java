/**
 * A SECOND set of typical wrong answers, for the failure kinds WrongStudent does not cover:
 * a crash on an empty structure, an endless loop, endless recursion, a misspelled method name,
 * a method not written yet, a bug caught by a different test than in WrongStudent.
 * Methods for the other questions are left out on purpose (they show as "missing").
 * Invented by us from common novice mistakes, not real student data.
 */
public class WrongStudent2 {
    // Q1 bug: restores the stack correctly, but do-while pops once even when the stack is empty.
    public static int stackSize(Stack<Integer> s) {
        Stack<Integer> tmp = new Stack<>(); int n = 0;
        do { tmp.push(s.pop()); n++; } while (!s.isEmpty());
        while (!tmp.isEmpty()) s.push(tmp.pop());
        return n;
    }
    // Q3 bug: pops without checking that the stack is not empty: ")(" crashes.
    public static boolean isBalanced(String str) {
        Stack<Character> s = new Stack<>();
        for (char ch : str.toCharArray()) {
            if (ch == '(' || ch == '[' || ch == '{') s.push(ch);
            else if (ch == ')' || ch == ']' || ch == '}') {
                char o = s.pop();
                if ((ch == ')' && o != '(') || (ch == ']' && o != '[') || (ch == '}' && o != '{')) return false;
            }
        }
        return s.isEmpty();
    }
    // Q7 bug: forgets p = p.getNext(): an endless loop.
    public static int listLength(Node<Integer> head) {
        int n = 0; Node<Integer> p = head;
        while (p != null) { n++; }
        return n;
    }
    // Q8 bug: the name is misspelled (countof instead of countOf).
    public static int countof(Node<Integer> head, int x) {
        int n = 0;
        for (Node<Integer> p = head; p != null; p = p.getNext()) if (p.getValue() == x) n++;
        return n;
    }
    // Q9: not written yet (the starter template's stub).
    public static Node<Integer> insertSorted(Node<Integer> head, int x) { throw new UnsupportedOperationException(); }
    // Q11 bug: passes t instead of t.getRight(): recursion that never ends.
    public static int countNodes(BinNode<Integer> t) {
        if (t == null) return 0;
        return 1 + countNodes(t.getLeft()) + countNodes(t);
    }
    // Q14 bug: the bounds are passed the wrong way round, so a correct tree fails.
    public static boolean isBST(BinNode<Integer> t) { return bst(t, Integer.MIN_VALUE, Integer.MAX_VALUE); }
    private static boolean bst(BinNode<Integer> t, int lo, int hi) {
        if (t == null) return true;
        int v = t.getValue();
        if (v <= lo || v >= hi) return false;
        return bst(t.getLeft(), v, hi) && bst(t.getRight(), lo, v);
    }
    // Q15 bug: no null check: a node with one child crashes the recursion.
    public static int countAtLevel(BinNode<Integer> t, int k) {
        if (k == 0) return 1;
        return countAtLevel(t.getLeft(), k - 1) + countAtLevel(t.getRight(), k - 1);
    }
}
