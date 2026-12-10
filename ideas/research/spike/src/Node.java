/** Simplified version of the Node<T> class used in the Israeli CS bagrut (unit4 style). */
public class Node<T> {
    private T value;
    private Node<T> next;
    public Node(T value) { this(value, null); }
    public Node(T value, Node<T> next) { this.value = value; this.next = next; }
    public T getValue() { return value; }
    public Node<T> getNext() { return next; }
    public boolean hasNext() { return next != null; }
    public void setValue(T value) { this.value = value; }
    public void setNext(Node<T> next) { this.next = next; }
}
