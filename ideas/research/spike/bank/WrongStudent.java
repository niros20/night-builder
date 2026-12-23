/**
 * One typical WRONG answer per question: the bug the tests (and later the hints) must catch.
 * Each comment names the bug. Invented by us from common novice mistakes, not real student data.
 */
public class WrongStudent {
    // Q1 bug: counts correctly but does not restore the stack.
    public static int stackSize(Stack<Integer> s) { int n = 0; while (!s.isEmpty()) { s.pop(); n++; } return n; }
    // Q2 bug: assigns the parameter (s = tmp). The caller's stack is left empty.
    public static void removeAll(Stack<Integer> s, int x) {
        Stack<Integer> tmp = new Stack<>();
        while (!s.isEmpty()) { int v = s.pop(); if (v != x) tmp.push(v); }
        s = tmp;
    }
    // Q3 bug: forgets to check that nothing is left open at the end: "((" passes.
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
        return true;
    }
    // Q4 bug: does not restore the queue.
    public static int queueSize(Queue<Integer> q) { int n = 0; while (!q.isEmpty()) { q.remove(); n++; } return n; }
    // Q5 bug: max starts at 0, so a queue of negatives returns 0.
    public static int queueMax(Queue<Integer> q) {
        Queue<Integer> tmp = new Queue<>();
        int max = 0;
        while (!q.isEmpty()) { int v = q.remove(); if (v > max) max = v; tmp.insert(v); }
        while (!tmp.isEmpty()) q.insert(tmp.remove());
        return max;
    }
    // Q6 bug: copies what is left of a, forgets what is left of b.
    public static Queue<Integer> mergeSorted(Queue<Integer> a, Queue<Integer> b) {
        Queue<Integer> r = new Queue<>();
        while (!a.isEmpty() && !b.isEmpty()) r.insert(a.head() <= b.head() ? a.remove() : b.remove());
        while (!a.isEmpty()) r.insert(a.remove());
        return r;
    }
    // Q7 bug: p.hasNext() as the loop condition: crashes on an empty list.
    public static int listLength(Node<Integer> head) {
        int n = 1; Node<Integer> p = head;
        while (p.hasNext()) { n++; p = p.getNext(); }
        return n;
    }
    // Q8 bug: stops before the last node.
    public static int countOf(Node<Integer> head, int x) {
        int n = 0; Node<Integer> p = head;
        while (p != null && p.hasNext()) { if (p.getValue() == x) n++; p = p.getNext(); }
        return n;
    }
    // Q9 bug: never inserts before the head (x smaller than everything is lost).
    public static Node<Integer> insertSorted(Node<Integer> head, int x) {
        if (head == null) return new Node<>(x);
        Node<Integer> p = head;
        while (p.hasNext() && p.getNext().getValue() < x) p = p.getNext();
        p.setNext(new Node<>(x, p.getNext()));
        return head;
    }
    // Q10 bug: reverses correctly but returns the OLD head (now the last node).
    public static Node<Integer> reverseList(Node<Integer> head) {
        Node<Integer> prev = null, p = head;
        while (p != null) { Node<Integer> next = p.getNext(); p.setNext(prev); prev = p; p = next; }
        return head;
    }
    // Q11 bug: counts leaves only (forgets the node itself when it has children).
    public static int countNodes(BinNode<Integer> t) {
        if (t == null) return 0;
        if (!t.hasLeft() && !t.hasRight()) return 1;
        return countNodes(t.getLeft()) + countNodes(t.getRight());
    }
    // Q12 bug: empty tree = 0, so every height is one too big.
    public static int height(BinNode<Integer> t) {
        if (t == null) return 0;
        return 1 + Math.max(height(t.getLeft()), height(t.getRight()));
    }
    // Q13 bug: a node with ONE child is treated as a leaf.
    public static int sumLeaves(BinNode<Integer> t) {
        if (t == null) return 0;
        if (!t.hasLeft() || !t.hasRight()) return t.getValue();
        return sumLeaves(t.getLeft()) + sumLeaves(t.getRight());
    }
    // Q14 bug (the classic): checks only the direct children, not the whole subtree.
    public static boolean isBST(BinNode<Integer> t) {
        if (t == null) return true;
        if (t.hasLeft() && t.getLeft().getValue() >= t.getValue()) return false;
        if (t.hasRight() && t.getRight().getValue() <= t.getValue()) return false;
        return isBST(t.getLeft()) && isBST(t.getRight());
    }
    // Q15 bug: counts the root as level 1.
    public static int countAtLevel(BinNode<Integer> t, int k) {
        if (t == null) return 0;
        if (k == 1) return 1;
        return countAtLevel(t.getLeft(), k - 1) + countAtLevel(t.getRight(), k - 1);
    }

    // Q16 bug: one helper stack, there and back: the order comes back the same, nothing is reversed.
    public static void reverseStack(Stack<Integer> s) {
        Stack<Integer> tmp = new Stack<>();
        while (!s.isEmpty()) tmp.push(s.pop());
        while (!tmp.isEmpty()) s.push(tmp.pop());
    }
    // Q17 bug: never checks the head itself, so x in the first node is not removed.
    public static Node<Integer> removeFirst(Node<Integer> head, int x) {
        Node<Integer> p = head;
        while (p != null && p.hasNext()) {
            if (p.getNext().getValue() == x) { p.setNext(p.getNext().getNext()); return head; }
            p = p.getNext();
        }
        return head;
    }
    // Q18 bug: returns false in the middle of the loop: the queue is left half empty.
    public static boolean isSortedQueue(Queue<Integer> q) {
        Queue<Integer> tmp = new Queue<>(); Integer prev = null;
        while (!q.isEmpty()) {
            int v = q.remove();
            if (prev != null && v < prev) return false;
            prev = v; tmp.insert(v);
        }
        while (!tmp.isEmpty()) q.insert(tmp.remove());
        return true;
    }
    // Q19 bug: treats the tree as a search tree and only looks to the right of small nodes.
    public static int countGreater(BinNode<Integer> t, int x) {
        if (t == null) return 0;
        if (t.getValue() <= x) return countGreater(t.getRight(), x);
        return 1 + countGreater(t.getLeft(), x) + countGreater(t.getRight(), x);
    }
    // Q20 bug (the classic): the second line reads getLeft() AFTER it was already replaced.
    public static void mirror(BinNode<Integer> t) {
        if (t == null) return;
        t.setLeft(t.getRight());
        t.setRight(t.getLeft());
        mirror(t.getLeft()); mirror(t.getRight());
    }
    // Q21 bug: visits left, then the node, then right: that is inorder, not preorder.
    public static String preorder(BinNode<Integer> t) {
        if (t == null) return "";
        String l = preorder(t.getLeft()), r = preorder(t.getRight());
        return ((l.isEmpty() ? "" : l + " ") + t.getValue() + (r.isEmpty() ? "" : " " + r));
    }
    // Q22 bug: inserts the removed value BEFORE the recursive call, so the order comes back the same.
    public static void reverseQueue(Queue<Integer> q) {
        reverseHelper(q, size(q));
    }
    private static int size(Queue<Integer> q) { Queue<Integer> t = new Queue<>(); int n = 0; while (!q.isEmpty()) { t.insert(q.remove()); n++; } while (!t.isEmpty()) q.insert(t.remove()); return n; }
    private static void reverseHelper(Queue<Integer> q, int n) {
        if (n == 0) return;
        q.insert(q.remove());
        reverseHelper(q, n - 1);
    }
}
