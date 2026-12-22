/**
 * Reference solutions for 15 bagrut-style questions (run 16, "night 1" prep of idea 1).
 * Questions (Hebrew text in QUESTIONS.md). Written by us in the style of the
 * Israeli CS bagrut; NOT copied from real exams.
 */
public class Solution {
    // ---------- Stack ----------
    /** Q1: number of items; the stack must be unchanged afterwards. */
    public static int stackSize(Stack<Integer> s) {
        Stack<Integer> tmp = new Stack<>();
        int n = 0;
        while (!s.isEmpty()) { tmp.push(s.pop()); n++; }
        while (!tmp.isEmpty()) s.push(tmp.pop());
        return n;
    }
    /** Q2: remove every x from the stack; the order of the rest stays the same. */
    public static void removeAll(Stack<Integer> s, int x) {
        Stack<Integer> tmp = new Stack<>();
        while (!s.isEmpty()) { int v = s.pop(); if (v != x) tmp.push(v); }
        while (!tmp.isEmpty()) s.push(tmp.pop());
    }
    /** Q3: are the brackets ( ) [ ] { } balanced? Other characters are ignored. */
    public static boolean isBalanced(String str) {
        Stack<Character> s = new Stack<>();
        for (char ch : str.toCharArray()) {
            if (ch == '(' || ch == '[' || ch == '{') s.push(ch);
            else if (ch == ')' || ch == ']' || ch == '}') {
                if (s.isEmpty()) return false;
                char o = s.pop();
                if ((ch == ')' && o != '(') || (ch == ']' && o != '[') || (ch == '}' && o != '{')) return false;
            }
        }
        return s.isEmpty();
    }
    // ---------- Queue ----------
    /** Q4: number of items; the queue must be unchanged afterwards. */
    public static int queueSize(Queue<Integer> q) {
        Queue<Integer> tmp = new Queue<>();
        int n = 0;
        while (!q.isEmpty()) { tmp.insert(q.remove()); n++; }
        while (!tmp.isEmpty()) q.insert(tmp.remove());
        return n;
    }
    /** Q5: the largest value in a non-empty queue; the queue must be unchanged. */
    public static int queueMax(Queue<Integer> q) {
        Queue<Integer> tmp = new Queue<>();
        int max = q.head();
        while (!q.isEmpty()) { int v = q.remove(); if (v > max) max = v; tmp.insert(v); }
        while (!tmp.isEmpty()) q.insert(tmp.remove());
        return max;
    }
    /** Q6: merge two queues sorted ascending (front = smallest) into a new sorted queue. a and b may be emptied. */
    public static Queue<Integer> mergeSorted(Queue<Integer> a, Queue<Integer> b) {
        Queue<Integer> r = new Queue<>();
        while (!a.isEmpty() && !b.isEmpty()) r.insert(a.head() <= b.head() ? a.remove() : b.remove());
        while (!a.isEmpty()) r.insert(a.remove());
        while (!b.isEmpty()) r.insert(b.remove());
        return r;
    }
    // ---------- Linked list (Node) ----------
    /** Q7: number of nodes. */
    public static int listLength(Node<Integer> head) {
        int n = 0;
        for (Node<Integer> p = head; p != null; p = p.getNext()) n++;
        return n;
    }
    /** Q8: how many times x appears. */
    public static int countOf(Node<Integer> head, int x) {
        int n = 0;
        for (Node<Integer> p = head; p != null; p = p.getNext()) if (p.getValue() == x) n++;
        return n;
    }
    /** Q9: insert x into an ascending list, keep it ascending, return the (possibly new) head. */
    public static Node<Integer> insertSorted(Node<Integer> head, int x) {
        if (head == null || x <= head.getValue()) return new Node<>(x, head);
        Node<Integer> p = head;
        while (p.hasNext() && p.getNext().getValue() < x) p = p.getNext();
        p.setNext(new Node<>(x, p.getNext()));
        return head;
    }
    /** Q10: reverse the list in place, return the new head. */
    public static Node<Integer> reverseList(Node<Integer> head) {
        Node<Integer> prev = null, p = head;
        while (p != null) { Node<Integer> next = p.getNext(); p.setNext(prev); prev = p; p = next; }
        return prev;
    }
    // ---------- Binary tree (BinNode) ----------
    /** Q11: number of nodes (null = 0). */
    public static int countNodes(BinNode<Integer> t) {
        if (t == null) return 0;
        return 1 + countNodes(t.getLeft()) + countNodes(t.getRight());
    }
    /** Q12: height. Empty tree = -1, a single node = 0. */
    public static int height(BinNode<Integer> t) {
        if (t == null) return -1;
        return 1 + Math.max(height(t.getLeft()), height(t.getRight()));
    }
    /** Q13: sum of the leaves only. */
    public static int sumLeaves(BinNode<Integer> t) {
        if (t == null) return 0;
        if (!t.hasLeft() && !t.hasRight()) return t.getValue();
        return sumLeaves(t.getLeft()) + sumLeaves(t.getRight());
    }
    /** Q14: is it a binary search tree (left < node < right, for the WHOLE subtree)? */
    public static boolean isBST(BinNode<Integer> t) { return bst(t, Long.MIN_VALUE, Long.MAX_VALUE); }
    private static boolean bst(BinNode<Integer> t, long lo, long hi) {
        if (t == null) return true;
        int v = t.getValue();
        return v > lo && v < hi && bst(t.getLeft(), lo, v) && bst(t.getRight(), v, hi);
    }
    /** Q15: number of nodes at level k (root = level 0). */
    public static int countAtLevel(BinNode<Integer> t, int k) {
        if (t == null || k < 0) return 0;
        if (k == 0) return 1;
        return countAtLevel(t.getLeft(), k - 1) + countAtLevel(t.getRight(), k - 1);
    }
}
