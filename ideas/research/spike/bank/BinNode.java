/** Simplified bagrut BinNode<T>. */
public class BinNode<T> {
    private T value;
    private BinNode<T> left, right;
    public BinNode(T value) { this.value = value; }
    public BinNode(BinNode<T> left, T value, BinNode<T> right) { this.left = left; this.value = value; this.right = right; }
    public T getValue() { return value; }
    public BinNode<T> getLeft() { return left; }
    public BinNode<T> getRight() { return right; }
    public boolean hasLeft() { return left != null; }
    public boolean hasRight() { return right != null; }
    public void setValue(T v) { value = v; }
    public void setLeft(BinNode<T> l) { left = l; }
    public void setRight(BinNode<T> r) { right = r; }
}
